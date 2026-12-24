import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { stripe } from '@/lib/stripe';
import { serverEnv } from '@/lib/serverEnv';
import { sanityWriteClient } from '@/lib/sanity/writeClient';
import { urlFor } from '@/lib/sanity/image';
import { variantDetail } from '@/lib/products';
import { createShipment } from '@/lib/fulfillment/shipping';
import {
  sendOrderConfirmation,
  sendNewOrderNotification,
  sendLowStockAlert,
  sendRefundConfirmation,
  sendPartialRefundConfirmation,
} from '@/lib/fulfillment/email';
import { contactFromSession } from '@/lib/stripe/customer';
import { handleCheckoutExpired, markRecovered } from '@/lib/stripe/cartReminder';
import { findBespokeForLink, markBespokePaid, type PaidBespoke } from '@/lib/stripe/bespoke';
import { reconcileProductStatus, collectLowStock } from '@/lib/inventory';
import {
  ENGRAVING_PRICE_PENCE,
  backorderLine,
  madeToOrderLine,
} from '@/lib/shop/madeToOrder';
import { addressWarning, importChargesNoticeFor } from '@/lib/shop/shipping';
import type { FulfillmentLine, SanityImageRef } from '@/types';
import { STRIPE_EVENT_ID_PREFIX } from '@/lib/stripe/eventLedger';

// Stripe signature verification uses Node crypto — Edge would break it.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SAFE_KEY_RE = /^[A-Za-z0-9_-]+$/;

export async function POST(req: Request) {
  const signature = req.headers.get('stripe-signature');
  if (!signature) {
    return NextResponse.json({ error: 'Missing signature.' }, { status: 400 });
  }

  // ── CRITICAL: read the RAW body. Do NOT parse JSON before verifying, or the
  // cryptographic signature check will fail. req.text() preserves the exact bytes.
  const rawBody = await req.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      serverEnv.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    console.error('[webhook] signature verification failed', err);
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 400 });
  }

  // ── Idempotency: Stripe delivers at-least-once and retries on non-2xx.
  // If we've already recorded this event, acknowledge and stop.
  // The ledger id is dotted (STRIPE_EVENT_ID_PREFIX) so the record is token-only
  // in the public dataset; events recorded before December 2026 may still sit
  // under the bare event id, so check both.
  const ledgerId = `${STRIPE_EVENT_ID_PREFIX}${event.id}`;
  try {
    const already = (await sanityWriteClient.getDocuments([ledgerId, event.id])).some(Boolean);
    if (already) {
      return NextResponse.json({ received: true, duplicate: true });
    }
  } catch (err) {
    console.error('[webhook] idempotency check failed', err);
    // Fall through — better to attempt processing than to drop the event.
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed':
        await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
        break;
      // An unpaid checkout ran out: list it and maybe send its one reminder.
      case 'checkout.session.expired':
        await handleCheckoutExpired(event.data.object as Stripe.Checkout.Session);
        break;
      case 'charge.refunded':
        await handleChargeRefunded(
          event.data.object as Stripe.Charge,
          (event.data.previous_attributes as Partial<Stripe.Charge> | undefined)?.amount_refunded ?? 0
        );
        break;
      // Extend here: payment_intent.payment_failed, dispute events, etc.
      default:
        // Ignore unhandled types but still record them below.
        break;
    }

    // Record the event AFTER successful handling so a mid-run failure lets
    // Stripe retry. (Narrow duplicate-delivery race is acceptable for v1.)
    await sanityWriteClient.createOrReplace({
      _id: ledgerId,
      _type: 'stripeEvent',
      type: event.type,
      processedAt: new Date().toISOString(),
    });

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error('[webhook] handler error', err);
    // Return 500 so Stripe retries the delivery.
    return NextResponse.json({ error: 'Handler failed.' }, { status: 500 });
  }
}

/** One order line as stored on the order; `imageUrl` is for the emails only. */
interface OrderLineSnapshot {
  _key: string;
  _type: 'orderLine';
  /** Absent for a bespoke line paid through a Stripe payment link. */
  product?: { _type: 'reference'; _ref: string; _weak: true };
  variantKey?: string;
  sku: string;
  titleSnapshot: string;
  quantity: number;
  unitPriceGBP: number;
  madeToOrder?: boolean;
  customSize?: string;
  engraving?: string;
  engravingGBP?: number;
  largeSizeGBP?: number;
  notes?: string;
  /** Sold past its stock with Allow Backorder on: made to order. */
  backorder?: boolean;
  /** Made-to-order and backordered lines: the lead time quoted, e.g. "Ships in 8–12 weeks". */
  leadTime?: string;
  imageUrl: string | null;
}

async function handleCheckoutCompleted(sessionStub: Stripe.Checkout.Session) {
  // Retrieve a fresh, complete session (shipping/customer details reliably present).
  const session = await stripe.checkout.sessions.retrieve(sessionStub.id);

  if (session.payment_status !== 'paid') {
    // Only fulfill genuinely paid sessions.
    return;
  }

  const orderId = `order.${session.id}`;

  // ── IDEMPOTENCY GUARD — keyed on the ORDER, not the event. ──
  // The stripeEvent ledger is written only AFTER this function returns, so it
  // cannot protect the work inside it: if fulfillment succeeds and that ledger
  // write then fails, we answer 500, Stripe retries, the ledger still shows
  // nothing, and we land back here. createIfNotExists makes the order itself
  // safe to repeat — but the stock decrement below is a `dec()` and the
  // confirmation email is a send, and BOTH would run a second time.
  //
  // The order doc is the real unit of work, so gate on it. Any repeat delivery
  // — retry after a partial failure, or a concurrent duplicate that lost the
  // race to create it — stops here having changed nothing.
  const existingOrder = await sanityWriteClient.getDocument(orderId);
  if (existingOrder) {
    console.info('[webhook] order already fulfilled, skipping', orderId);
    return;
  }

  // Parse the compact fulfillment map written at checkout creation.
  let fulfillmentLines: FulfillmentLine[] = [];
  try {
    fulfillmentLines = JSON.parse(session.metadata?.cart ?? '[]');
  } catch {
    console.error('[webhook] could not parse cart metadata for', session.id);
  }

  // Resolve SKUs/titles/prices from Sanity for the order snapshot.
  const orderLines: OrderLineSnapshot[] = [];
  for (const [i, fl] of fulfillmentLines.entries()) {
    const doc = await sanityWriteClient.fetch(
      `*[_type == "product" && _id == $pid][0]{
        _id, title, madeToOrderMessage,
        "image": images[0],
        "variant": variants[_key == $vkey][0]{
          _key, sku, priceGBP, madeToOrder, metalType, metals, customMaterial, size
        },
        "variants": variants[]{ metalType, metals, customMaterial }
      }`,
      { pid: fl.p, vkey: fl.v }
    );
    if (!doc?.variant) continue;
    // Square thumbnail for the confirmation email. Retina: request 2x (112px)
    // for a 56px display. imageUrl is email-only — kept off the order snapshot.
    const imageUrl = doc.image
      ? urlFor(doc.image).width(112).height(112).fit('crop').url()
      : null;
    const madeToOrder = Boolean(doc.variant.madeToOrder);
    // Engraving and notes were validated (made-to-order rings only) and the
    // engraving charged at checkout; notes travel in metadata key `n<index>`.
    const engraving = madeToOrder ? fl.e : undefined;
    // The larger-size surcharge the checkout charged for this line (pence).
    const largeSizeGBP = madeToOrder && fl.x ? fl.x : undefined;
    const notes = madeToOrder ? session.metadata?.[`n${i}`] : undefined;
    // Flagged at checkout: sold past its stock with Allow Backorder on.
    const backorder = !madeToOrder && fl.b === 1;
    const leadTime = madeToOrder
      ? madeToOrderLine(doc.madeToOrderMessage)
      : backorder
        ? backorderLine(doc.madeToOrderMessage)
        : undefined;
    orderLines.push({
      // Indexed: two sizes of one made-to-order variant are two lines.
      _key: `${doc._id}-${doc.variant._key}-${i}`,
      _type: 'orderLine',
      product: { _type: 'reference', _ref: doc._id, _weak: true },
      variantKey: doc.variant._key as string,
      sku: doc.variant.sku as string,
      // With the material and stocked size when they tell this piece apart.
      titleSnapshot: [doc.title as string, variantDetail(doc.variant, doc.variants ?? [])]
        .filter(Boolean)
        .join(' — '),
      quantity: fl.q,
      unitPriceGBP: doc.variant.priceGBP as number,
      ...(madeToOrder ? { madeToOrder: true, customSize: fl.s ?? '' } : {}),
      ...(engraving ? { engraving, engravingGBP: ENGRAVING_PRICE_PENCE } : {}),
      ...(largeSizeGBP ? { largeSizeGBP } : {}),
      ...(notes ? { notes } : {}),
      ...(backorder ? { backorder: true } : {}),
      ...(leadTime ? { leadTime } : {}),
      imageUrl,
    });
  }

  // Not a shop checkout: a Stripe Payment Link (or any checkout made outside
  // the website, e.g. for a bespoke piece) carries no `cart` map. Take the
  // lines from what Stripe charged instead, so the order and the emails still
  // list what was bought rather than coming out empty.
  const fromShop = Boolean(session.metadata?.cart);
  const paymentLinkId = !session.payment_link
    ? null
    : typeof session.payment_link === 'string'
      ? session.payment_link
      : session.payment_link.id;
  // A bespoke link from the Admin: read its entry once, for the line's size,
  // engraving and notes here and to mark it paid below.
  let bespoke: PaidBespoke | null = null;
  if (!fromShop) {
    if (paymentLinkId) bespoke = await findBespokeForLink(paymentLinkId);
    const charged = await stripe.checkout.sessions.listLineItems(session.id, {
      limit: 100,
      expand: ['data.price.product'],
    });
    for (const [i, li] of charged.data.entries()) {
      const product = li.price?.product;
      const image =
        product && typeof product === 'object' && !product.deleted ? product.images?.[0] : undefined;
      const quantity = li.quantity ?? 1;
      orderLines.push({
        _key: `stripe-${i}`,
        _type: 'orderLine',
        sku: 'Bespoke',
        titleSnapshot: li.description ?? 'Bespoke piece',
        quantity,
        unitPriceGBP: li.price?.unit_amount ?? Math.round(li.amount_subtotal / quantity),
        // The same line fields as a made-to-order shop line, so the Admin and
        // emails treat both alike. A bespoke link sells one piece: its first line.
        ...(bespoke && i === 0
          ? {
              madeToOrder: true,
              ...(bespoke.size ? { customSize: bespoke.size } : {}),
              ...(bespoke.engraving ? { engraving: bespoke.engraving } : {}),
              ...(bespoke.notes ? { notes: bespoke.notes } : {}),
            }
          : {}),
        imageUrl: image ?? null,
      });
    }
  }

  const now = new Date();
  const orderNumber = `CQ-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}-${session.id.slice(-8).toUpperCase()}`;

  // Buyer details are used below to ship and to email — and then dropped.
  // They are NOT written to the order document: the Sanity dataset is public,
  // and Stripe already holds this. See the order schema's no-PII note.
  const contact = contactFromSession(session);
  // Stripe accepts any postcode under any country: flag one that doesn't fit
  // the country chosen, so the studio checks before posting.
  const checkAddress = contact.address
    ? addressWarning(contact.address.country, contact.address.postalCode)
    : null;

  const paymentIntentId =
    typeof session.payment_intent === 'string'
      ? session.payment_intent
      : session.payment_intent?.id ?? null;

  // ── Inventory deduction + order creation in ONE atomic transaction. ──
  const tx = sanityWriteClient.transaction();

  tx.createIfNotExists({
    _id: orderId,
    _type: 'order',
    orderNumber,
    // A payment-only link (a top-up or difference) has nothing to post, so it
    // goes straight to Fulfilled rather than sitting in To fulfil.
    status: bespoke?.noShipping ? 'delivered' : 'paid',
    ...(bespoke?.noShipping ? { notes: 'Payment only: nothing to post.' } : {}),
    stripeSessionId: session.id,
    stripePaymentIntentId: paymentIntentId,
    ...(fromShop ? {} : { source: 'payment_link' }),
    ...(checkAddress ? { addressWarning: checkAddress } : {}),
    // imageUrl is derived (email-only) — keep it out of the persisted snapshot.
    lines: orderLines.map(({ imageUrl: _imageUrl, ...persisted }) => persisted),
    totalGBP: session.amount_total ?? 0,
    currency: session.currency ?? 'gbp',
    createdAt: now.toISOString(),
  });

  // Atomic per-variant stock decrement. Oversell is already prevented at
  // checkout (server-side stock check), so a negative here should not occur;
  // if it does, it surfaces as negative stock for staff to notice rather than
  // being silently hidden. (A hard reservation at session creation is the
  // future upgrade — see the plan's documented v1 tradeoff.)
  // Made-to-order pieces are never stock-tracked, so they are skipped.
  for (const l of orderLines) {
    // Made to order, or bespoke (no shop product): nothing to deduct.
    if (!l.product || l.madeToOrder || !l.variantKey || !SAFE_KEY_RE.test(l.variantKey)) continue;
    tx.patch(l.product._ref, (p) =>
      p.dec({ [`variants[_key=="${l.variantKey}"].stockQuantity`]: l.quantity })
    );
  }

  await tx.commit({ autoGenerateArrayKeys: false });

  // ── AUTO INVENTORY STATUS + LOW-STOCK ALERT ──
  // Flip products to "sold out" automatically and warn the owner when a SKU
  // drops to its threshold. Best-effort; never fails the webhook.
  try {
    const docs = await reconcileProductStatus(fulfillmentLines.map((fl) => fl.p));
    const low = collectLowStock(docs);
    if (low.length > 0) await sendLowStockAlert({ items: low });
  } catch (err) {
    console.error('[webhook] status/low-stock reconcile error', err);
  }

  // ── POST-PURCHASE OPERATIONS (placeholders) ──
  // Isolated so a failure here never fails the webhook (idempotency + the
  // recorded event mean we won't re-run inventory on retry anyway).
  try {
    await createShipment({
      orderId,
      orderNumber,
      email: contact.email,
      shippingAddress: contact.address ? { name: contact.name, ...contact.address } : null,
      lines: orderLines.map((l) => ({ sku: l.sku, title: l.titleSnapshot, quantity: l.quantity })),
    });
  } catch (err) {
    console.error('[webhook] shipping placeholder error', err);
  }

  const emailLines = orderLines.map((l) => ({
    title: l.titleSnapshot,
    sku: l.sku,
    quantity: l.quantity,
    unitPriceGBP: l.unitPriceGBP,
    imageUrl: l.imageUrl,
    madeToOrder: l.madeToOrder,
    leadTime: l.leadTime,
    customSize: l.customSize,
    largeSizeGBP: l.largeSizeGBP,
    engraving: l.engraving,
    engravingGBP: l.engravingGBP,
    notes: l.notes,
  }));

  try {
    await sendOrderConfirmation({
      to: contact.email,
      orderNumber,
      // A bespoke line's notes are the workshop's own: the studio's email only.
      lines: bespoke ? emailLines.map((l) => ({ ...l, notes: undefined })) : emailLines,
      shippingGBP: session.shipping_cost?.amount_total ?? null,
      totalGBP: session.amount_total ?? 0,
      currency: session.currency ?? 'gbp',
      importNotice: importChargesNoticeFor(contact.address?.country),
    });
  } catch (err) {
    console.error('[webhook] email placeholder error', err);
  }

  // Tell the studio. Separate from the buyer's email so one failing never
  // costs the other.
  try {
    await sendNewOrderNotification({
      orderNumber,
      lines: emailLines,
      shippingGBP: session.shipping_cost?.amount_total ?? null,
      totalGBP: session.amount_total ?? 0,
      currency: session.currency ?? 'gbp',
      customer: contact,
      addressWarning: checkAddress,
      dashboardUrl: paymentIntentId
        ? `https://dashboard.stripe.com/${session.livemode ? '' : 'test/'}payments/${paymentIntentId}`
        : null,
    });
  } catch (err) {
    console.error('[webhook] new-order notification error', err);
  }

  // A bespoke payment link from the Admin: mark its entry paid.
  if (bespoke) {
    try {
      await markBespokePaid(bespoke._id, orderNumber);
    } catch (err) {
      console.error('[webhook] could not mark bespoke link paid', err);
    }
  }

  // An unpaid checkout this buyer left earlier now counts as recovered.
  try {
    await markRecovered(session, orderNumber);
  } catch (err) {
    console.error('[webhook] could not mark recovered checkout', err);
  }
}

/**
 * Refund automation. When the owner issues a full refund from the Stripe
 * dashboard, Stripe sends charge.refunded — we restock the items and mark the
 * order 'refunded' so the store stays consistent with zero manual work, then
 * email the buyer that the refund is on its way.
 * A partial refund (usually a return, less its deductions) adds a line to the
 * order's Internal Notes and emails the buyer the amount. It does not restock:
 * Stripe doesn't say which piece came back, so that needs a human.
 */
async function handleChargeRefunded(charge: Stripe.Charge, refundedBefore: number) {
  const isFullRefund =
    charge.refunded && charge.amount_refunded === charge.amount;

  const paymentIntentId =
    typeof charge.payment_intent === 'string'
      ? charge.payment_intent
      : charge.payment_intent?.id;
  if (!paymentIntentId) return;

  const order = (await sanityWriteClient.fetch(
    `*[_type == "order" && stripePaymentIntentId == $pi][0]{
      _id, _rev, status, notes, orderNumber, stripeSessionId,
      "lines": lines[]{
        "pid": product._ref, variantKey, quantity, madeToOrder,
        sku, titleSnapshot, unitPriceGBP, customSize, largeSizeGBP, engraving, engravingGBP,
        "image": product->images[0]
      }
    }`,
    { pi: paymentIntentId }
  )) as {
    _id: string;
    _rev: string;
    status: string;
    notes?: string;
    orderNumber: string;
    stripeSessionId?: string;
    lines?: Array<{
      pid?: string;
      variantKey?: string;
      quantity?: number;
      madeToOrder?: boolean;
      sku?: string;
      titleSnapshot?: string;
      unitPriceGBP?: number;
      customSize?: string;
      largeSizeGBP?: number;
      engraving?: string;
      engravingGBP?: number;
      image?: SanityImageRef | null;
    }>;
  } | null;

  if (!order) {
    console.warn('[webhook] refund: no order for PI', paymentIntentId);
    return;
  }
  if (order.status === 'refunded') return; // already handled

  if (!isFullRefund) {
    const pounds = (pence: number) =>
      new Intl.NumberFormat('en-GB', {
        style: 'currency',
        currency: charge.currency.toUpperCase(),
      }).format(pence / 100);
    // The running total is unique to each refund, so it also marks a repeat
    // delivery of one already handled.
    const soFar = `${pounds(charge.amount_refunded)} of ${pounds(charge.amount)} refunded so far`;
    if (order.notes?.includes(soFar)) return;
    const refundGBP = charge.amount_refunded - refundedBefore;
    const date = new Date().toLocaleDateString('en-GB', { timeZone: 'Europe/London' });
    const line = `${date}: partial refund of ${pounds(refundGBP)} (${soFar}). Stock not changed: add back any returned piece by hand.`;
    // Added to whatever the studio has written, never over it. If the order
    // changed since it was read, this throws and Stripe's retry tries again.
    await sanityWriteClient
      .patch(order._id)
      .ifRevisionId(order._rev)
      .set({ notes: [order.notes?.trimEnd(), line].filter(Boolean).join('\n') })
      .commit();
    try {
      const { email } = await refundBuyer(charge, order.stripeSessionId);
      const sent = await sendPartialRefundConfirmation({
        to: email,
        orderNumber: order.orderNumber,
        refundGBP,
        earlierGBP: refundedBefore,
        orderTotalGBP: charge.amount,
        currency: charge.currency,
      });
      if (!sent.ok) console.error('[webhook] refund email not sent', order.orderNumber, sent.error);
    } catch (err) {
      console.error('[webhook] refund email error', err);
    }
    return;
  }

  const tx = sanityWriteClient.transaction();
  tx.patch(order._id, (p) => p.set({ status: 'refunded' }));
  for (const l of order.lines ?? []) {
    const qty = l.quantity ?? 0;
    // Made-to-order pieces were never taken from stock, so nothing goes back.
    if (l.pid && l.variantKey && SAFE_KEY_RE.test(l.variantKey) && qty > 0 && !l.madeToOrder) {
      tx.patch(l.pid, (p) =>
        p.inc({ [`variants[_key=="${l.variantKey}"].stockQuantity`]: qty })
      );
    }
  }
  await tx.commit({ autoGenerateArrayKeys: false });

  // Restock may re-activate a sold-out product.
  try {
    await reconcileProductStatus(
      (order.lines ?? []).map((l) => l.pid).filter(Boolean) as string[]
    );
  } catch (err) {
    console.error('[webhook] refund status reconcile error', err);
  }

  // Tell the buyer. Best-effort like the order emails: the refund itself is
  // done, so a failure here never fails the webhook.
  try {
    const { email, shippingGBP } = await refundBuyer(charge, order.stripeSessionId);
    const sent = await sendRefundConfirmation({
      to: email,
      orderNumber: order.orderNumber,
      lines: (order.lines ?? []).map((l) => ({
        title: l.titleSnapshot ?? '',
        sku: l.sku ?? '',
        quantity: l.quantity ?? 1,
        unitPriceGBP: l.unitPriceGBP ?? 0,
        imageUrl: l.image ? urlFor(l.image).width(112).height(112).fit('crop').url() : null,
        madeToOrder: l.madeToOrder,
        customSize: l.customSize,
        largeSizeGBP: l.largeSizeGBP,
        engraving: l.engraving,
        engravingGBP: l.engravingGBP,
      })),
      shippingGBP,
      totalGBP: charge.amount_refunded,
      currency: charge.currency,
    });
    if (!sent.ok) console.error('[webhook] refund email not sent', order.orderNumber, sent.error);
  } catch (err) {
    console.error('[webhook] refund email error', err);
  }
}

/**
 * Who to email about a refund, and the shipping they paid. Both live in Stripe
 * only; if the session can't be read, the charge still has the billing email.
 */
async function refundBuyer(charge: Stripe.Charge, sessionId: string | undefined) {
  const session = sessionId
    ? await stripe.checkout.sessions.retrieve(sessionId).catch((err) => {
        console.error('[webhook] refund: could not retrieve session', err);
        return null;
      })
    : null;
  return {
    email: (session && contactFromSession(session).email) ?? charge.billing_details?.email,
    shippingGBP: session?.shipping_cost?.amount_total ?? null,
  };
}
