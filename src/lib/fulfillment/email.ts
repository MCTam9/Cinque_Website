import 'server-only';
import { serverEnv } from '@/lib/serverEnv';
import { publicEnv } from '@/lib/env';
import type { OrderContact } from '@/lib/stripe/customer';
import {
  CHRISTMAS_CUTOFF,
  CHRISTMAS_CUTOFF_LABEL,
  MADE_TO_ORDER_LINE,
  lineTotalGBP,
  priceRows,
} from '@/lib/shop/madeToOrder';
import { carrierLabel, trackingUrl } from '@/lib/fulfillment/tracking';
import { absoluteUrl } from '@/lib/seo';
import { RETURNS_SHORT_IN_STOCK, RETURNS_SHORT_MADE_TO_ORDER } from '@/lib/returns';

/** The sku the Stripe webhook gives a line paid through a bespoke payment link. */
const BESPOKE_SKU = 'Bespoke';

/**
 * ─────────────────────────────────────────────────────────────
 * TRANSACTIONAL EMAIL — Resend, with Postmark as the fallback
 * ─────────────────────────────────────────────────────────────
 * Seven senders: order confirmation, a new-order notification to the studio,
 * shipping confirmation, refund confirmation, a public contact-form relay, an internal low-stock
 * alert and the cart reminder. All are best-effort: with no provider
 * configured they log and no-op, so local dev and the webhooks still work.
 *
 * Resend once RESEND_API_KEY is set: Postmark's free plan stops sending at 100
 * emails a month, which a busy month of orders (about 3 emails each) passes,
 * and Resend's allows 3,000 (100 a day). Postmark stays configured as the
 * fallback: an email Resend refuses or can't take is sent through Postmark
 * instead, so moving between them never drops one. Without the Resend key,
 * Postmark alone sends, as before.
 *
 * Both verify cinque.studio by DNS (Porkbun), side by side: Resend with a
 * DKIM TXT at `resend._domainkey` and MX + SPF on its `send.` subdomain;
 * Postmark with its own DKIM TXT and a Return-Path CNAME (`pm-bounces` →
 * pm.mtasv.net). Neither touches the root: mailboxes are iCloud (MX + SPF
 * include:icloud.com), and DMARC aggregate reports go to Valimail, not the
 * studio inbox.
 *
 * Both REST APIs are called directly with `fetch` rather than via an SDK: the
 * payload is a handful of fields, so the dependency buys nothing.
 *
 * HTML is assembled server-side as email markup (not browser DOM), and every
 * value that originates from a customer is HTML-escaped before interpolation.
 */

const RESEND_ENDPOINT = 'https://api.resend.com/emails';
const POSTMARK_ENDPOINT = 'https://api.postmarkapp.com/email';

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const money = (pence: number, currency: string) =>
  new Intl.NumberFormat('en-GB', { style: 'currency', currency: currency.toUpperCase() }).format(
    pence / 100
  );

/**
 * Brand tokens mirrored from tailwind.config.ts / globals.css so the emails read
 * as the storefront: Letter Gothic is a monospace face, so we fall back to a
 * Courier/monospace stack (web fonts are unreliable in mail clients but the
 * mono character carries the brand). Squared corners, hairline borders, warm
 * off-white ground — matching the site.
 */
const BRAND = {
  cararra: '#F1F0ED', // warm off-white — page ground
  graphite: '#4D4B4A', // primary text
  oslo: '#A6A3A1', // secondary / muted
  cloud: '#C9C8C4', // hairline borders
  redcurrent: '#B35947', // terracotta accent
  font: `'Courier New', Courier, ui-monospace, monospace`,
} as const;

// Absolute URL for the Cinque wordmark logo (PNG rendered from the brand SVG —
// SVG isn't email-safe). Served from /public at the site origin, so it resolves
// in production; on localhost it only loads for a client on the same host.
const LOGO_URL = `${publicEnv.NEXT_PUBLIC_SITE_URL}/figma/cinque-logo.png`;

function shell(title: string, bodyHtml: string, footerNote = ''): string {
  // Email-client-safe, table-based layout. All styles inline; no web fonts, no
  // rounded corners — an echo of the storefront's minimal monospace look.
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
</head>
<body style="margin:0;padding:0;background:${BRAND.cararra};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.cararra};">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:${BRAND.cararra};border:1px solid ${BRAND.cloud};">
          <!-- Masthead — left-aligned logo lockup -->
          <tr>
            <td align="left" style="padding:32px 32px 0 32px;">
              <img src="${LOGO_URL}" alt="Cinque" width="180" style="display:block;width:180px;max-width:62%;height:auto;border:0;outline:none;text-decoration:none;" />
            </td>
          </tr>
          <!-- Title -->
          <tr>
            <td style="padding:28px 32px 0 32px;">
              <h1 style="margin:0;font-family:${BRAND.font};font-size:20px;font-weight:400;letter-spacing:0.5px;color:${BRAND.graphite};">${escapeHtml(title)}</h1>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:16px 32px 36px 32px;font-family:${BRAND.font};font-size:14px;line-height:20px;color:${BRAND.graphite};">
              ${bodyHtml}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding:0 32px 32px 32px;">
              <div style="border-top:1px solid ${BRAND.cloud};padding-top:20px;font-family:${BRAND.font};font-size:11px;line-height:18px;color:${BRAND.oslo};">
                <a href="https://www.instagram.com/cinque.made" style="color:${BRAND.graphite};text-decoration:none;">Follow us on Instagram / @cinque.made</a><br><br>
                CINQUE / <a href="https://cinque.studio" style="color:${BRAND.oslo};text-decoration:none;">cinque.studio</a>${footerNote ? `<br><br>${footerNote}` : ''}
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export interface SendEmailResult {
  ok: boolean;
  id?: string;
  error?: string;
}

interface Message {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
  headers?: { Name: string; Value: string }[];
}

async function send(args: Message): Promise<SendEmailResult> {
  const safeArgs: Message = {
    ...args,
    subject: args.subject.replace(/[\r\n\u0000-\u001f]+/g, ' ').trim(),
  };
  const from = serverEnv.EMAIL_FROM;
  const resendKey = serverEnv.RESEND_API_KEY;
  const postmarkToken = serverEnv.POSTMARK_SERVER_TOKEN;
  if (!from || (!resendKey && !postmarkToken)) {
    console.info('[email] not configured — skipping send', {
      to: safeArgs.to,
      subject: safeArgs.subject,
    });
    return { ok: false, error: 'email not configured' };
  }
  if (resendKey) {
    const sent = await viaResend(resendKey, from, safeArgs);
    if (sent.ok || !postmarkToken) return sent;
    console.warn('[email] Resend failed — falling back to Postmark', { error: sent.error });
  }
  return viaPostmark(postmarkToken!, from, safeArgs);
}

async function viaResend(key: string, from: string, args: Message): Promise<SendEmailResult> {
  try {
    const res = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        from,
        to: [args.to],
        subject: args.subject,
        html: args.html,
        ...(args.replyTo ? { reply_to: args.replyTo } : {}),
        ...(args.headers
          ? { headers: Object.fromEntries(args.headers.map((h) => [h.Name, h.Value])) }
          : {}),
      }),
    });
    const body = (await res.json().catch(() => null)) as { id?: string; message?: string } | null;
    if (!res.ok || !body?.id) {
      const reason = body?.message ?? `HTTP ${res.status}`;
      console.error('[email] Resend send failed', { status: res.status, message: reason });
      return { ok: false, error: reason };
    }
    return { ok: true, id: body.id };
  } catch (err) {
    console.error('[email] Resend send threw', err);
    return { ok: false, error: 'send exception' };
  }
}

async function viaPostmark(token: string, from: string, args: Message): Promise<SendEmailResult> {
  try {
    const res = await fetch(POSTMARK_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Postmark-Server-Token': token,
      },
      body: JSON.stringify({
        From: from,
        To: args.to,
        Subject: args.subject,
        HtmlBody: args.html,
        ReplyTo: args.replyTo,
        ...(args.headers ? { Headers: args.headers } : {}),
        MessageStream: 'outbound',
      }),
    });
    // Postmark signals failure two ways: a non-2xx status, or a 200 carrying a
    // non-zero ErrorCode. Check both, or partial failures read as successes.
    const body = (await res.json().catch(() => null)) as
      | { ErrorCode?: number; Message?: string; MessageID?: string }
      | null;
    if (!res.ok || !body || (body.ErrorCode ?? 0) !== 0) {
      const reason = body?.Message ?? `HTTP ${res.status}`;
      console.error('[email] Postmark send failed', {
        status: res.status,
        errorCode: body?.ErrorCode,
        message: reason,
      });
      return { ok: false, error: reason };
    }
    return { ok: true, id: body.MessageID };
  } catch (err) {
    console.error('[email] Postmark send threw', err);
    return { ok: false, error: 'send exception' };
  }
}

// ── Order confirmation ────────────────────────────────────────
export interface OrderConfirmationInput {
  to?: string | null;
  orderNumber: string;
  lines: Array<{
    title: string;
    sku: string;
    quantity: number;
    /** The piece itself, per piece (pence); a larger size and engraving are added on top. */
    unitPriceGBP: number;
    imageUrl?: string | null;
    madeToOrder?: boolean;
    /** Made-to-order and backordered lines: the lead time quoted ("Ships in 8–12 weeks"). */
    leadTime?: string;
    /** Made to order: "UK Y (US 12¼)". */
    customSize?: string;
    largeSizeGBP?: number;
    engraving?: string;
    engravingGBP?: number;
    /** Made-to-order rings: changes already agreed with the studio. */
    notes?: string;
  }>;
  /** Shipping charged, in pence; 0 shows as "Free", omitted hides the row. */
  shippingGBP?: number | null;
  totalGBP: number;
  currency: string;
  /** International (DAP) orders: who pays import charges. Omitted for the UK. */
  importNotice?: string | null;
}

/** The import-charges paragraph for the buyer's emails; empty for the UK. */
function importNoticeHtml(notice: string | null | undefined): string {
  return notice ? `<p style="margin:20px 0 0 0;">${escapeHtml(notice)}</p>` : '';
}

/**
 * The returns terms that apply to this order, on a durable medium: in-stock
 * and/or made-to-order wording, with a link to the full policy.
 */
function returnsHtml(lines: OrderConfirmationInput['lines']): string {
  const madeForYou = (l: OrderConfirmationInput['lines'][number]) =>
    Boolean(l.madeToOrder) || l.sku === 'Bespoke';
  const parts = [
    lines.some((l) => !madeForYou(l)) ? RETURNS_SHORT_IN_STOCK : '',
    lines.some(madeForYou) ? RETURNS_SHORT_MADE_TO_ORDER : '',
  ].filter(Boolean);
  if (!parts.length) return '';
  const href = absoluteUrl('/shipping');
  return `<p style="margin:20px 0 0 0;color:${BRAND.oslo};font-size:12px;line-height:18px;">${parts
    .map(escapeHtml)
    .join(' ')} Full details: <a href="${href}" style="color:inherit;">Shipping &amp; Returns</a>.</p>`;
}

/** Each line's rows: the piece and its details, any breakdown, the line total. */
function lineRows(lines: OrderConfirmationInput['lines'], currency: string): string {
  const small = `font-size:12px;line-height:18px;`;
  const rule = `border-bottom:1px solid ${BRAND.cloud};`;
  return lines
    .map((l) => {
      // Left-aligned product thumbnail. Retina: request 2x, display 56px square.
      const thumb = l.imageUrl
        ? `<td width="56" style="padding-right:14px;vertical-align:top;">
             <img src="${escapeHtml(l.imageUrl)}" alt="" width="56" height="56" style="display:block;width:56px;height:56px;border:1px solid ${BRAND.cloud};" />
           </td>`
        : '';
      // Breakdown rows line up under the text, past the thumbnail.
      const indent = l.imageUrl ? 'padding-left:70px;' : '';
      // A bespoke piece (paid through its own link) has its price agreed up
      // front and its own lead time: no shop lead time and no breakdown.
      const bespoke = l.sku === BESPOKE_SKU;
      const details = [
        `<span style="color:${BRAND.oslo};${small}">${escapeHtml(l.sku)} &times; ${l.quantity}</span>`,
        bespoke && l.madeToOrder
          ? `<span style="${small}">Made to order</span>`
          : l.leadTime || l.madeToOrder
            ? `<span style="${small}">${escapeHtml(l.leadTime ?? MADE_TO_ORDER_LINE)}</span>`
            : '',
        l.customSize ? `<span style="${small}">Size ${escapeHtml(l.customSize)}</span>` : '',
        bespoke && l.engraving
          ? `<span style="${small}">Engraving “${escapeHtml(l.engraving)}”</span>`
          : '',
      ]
        .filter(Boolean)
        .map((d) => `<br>${d}`)
        .join('');
      const breakdown = (bespoke ? null : priceRows(l)) ?? [];
      const notes = l.notes
        ? `<tr><td colspan="2" style="padding:4px 0 0 0;${indent}${small}color:${BRAND.oslo};">Notes: ${escapeHtml(l.notes)}</td></tr>`
        : '';
      const total = money(lineTotalGBP(l), currency);
      // A line with no breakdown keeps its total beside the piece.
      const head = `<tr>
          <td style="padding:12px 0 ${breakdown.length || notes ? '6px' : '12px'} 0;vertical-align:top;${breakdown.length || notes ? '' : rule}">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
              ${thumb}
              <td style="vertical-align:top;font-family:${BRAND.font};font-size:14px;line-height:20px;color:${BRAND.graphite};">${escapeHtml(l.title)}${details}</td>
            </tr></table>
          </td>
          <td style="padding:12px 0 ${breakdown.length || notes ? '6px' : '12px'} 0;text-align:right;vertical-align:bottom;white-space:nowrap;${breakdown.length || notes ? '' : rule}">${breakdown.length || notes ? '' : total}</td>
        </tr>`;
      if (!breakdown.length && !notes) return head;
      const items = breakdown
        .map(
          (r) => `<tr>
          <td style="padding:2px 0;${indent}${small}">${escapeHtml(r.label)}</td>
          <td style="padding:2px 0;text-align:right;white-space:nowrap;${small}">${money(r.amount, currency)}</td>
        </tr>`
        )
        .join('');
      return `${head}${items}${notes}<tr>
          <td style="padding:6px 0 12px 0;${rule}"></td>
          <td style="padding:6px 0 12px 0;text-align:right;white-space:nowrap;${rule}">${total}</td>
        </tr>`;
    })
    .join('');
}

/**
 * Line items (with thumbnails), shipping and the total, shared by the order
 * and refund emails. Laid out like the cart: the piece's details one per line, then each
 * priced item (ring, larger size, engraving) on its own row with its amount in
 * the price column, and the line total under them.
 */
function orderTable(
  lines: OrderConfirmationInput['lines'],
  shippingGBP: number | null | undefined,
  totalGBP: number,
  currency: string,
  totalLabel = 'Total'
): string {
  const rows = lineRows(lines, currency);
  const shippingRow =
    shippingGBP == null
      ? ''
      : `<tr>
         <td style="padding:12px 0;border-bottom:1px solid ${BRAND.cloud};">Shipping</td>
         <td style="padding:12px 0;border-bottom:1px solid ${BRAND.cloud};text-align:right;white-space:nowrap;">${shippingGBP === 0 ? 'Free' : money(shippingGBP, currency)}</td>
       </tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;">
       ${rows}
       ${shippingRow}
       <tr>
         <td style="padding:16px 0 0 0;font-weight:700;">${totalLabel}</td>
         <td style="padding:16px 0 0 0;text-align:right;font-weight:700;white-space:nowrap;">${money(totalGBP, currency)}</td>
       </tr>
     </table>`;
}

export async function sendOrderConfirmation(
  input: OrderConfirmationInput
): Promise<SendEmailResult> {
  if (!input.to) {
    console.warn('[email] no recipient for order', input.orderNumber);
    return { ok: false, error: 'no recipient' };
  }
  const html = shell(
    'Thank you for your order',
    `<p style="margin:0 0 4px 0;">Order confirmed.</p>
     <p style="margin:0 0 20px 0;color:${BRAND.oslo};font-size:12px;letter-spacing:1px;text-transform:uppercase;">${escapeHtml(input.orderNumber)}</p>
     ${orderTable(input.lines, input.shippingGBP, input.totalGBP, input.currency)}
     ${importNoticeHtml(input.importNotice)}
     ${returnsHtml(input.lines)}
     <p style="margin:28px 0 0 0;color:${BRAND.graphite};">We&rsquo;ll email you again when your order ships.</p>`
  );
  return send({ to: input.to, subject: `Your Cinque order ${input.orderNumber}`, html });
}

// ── New-order notification (to the studio) ───────────────────
/** The studio's own inbox: new orders and contact-form enquiries land here. */
const STUDIO_INBOX = 'cindy@cinque.studio';

export interface NewOrderNotificationInput extends Omit<OrderConfirmationInput, 'to'> {
  customer: OrderContact;
  /** Stripe dashboard link to the payment, for refunds and full details. */
  dashboardUrl?: string | null;
  /** Why the shipping address needs checking before posting, if it does. */
  addressWarning?: string | null;
}

/**
 * Tells the studio an order has been paid, with everything needed to pack and
 * post it. The buyer's details travel in the email only: they are deliberately
 * not stored on the (public) Sanity order document.
 */
export async function sendNewOrderNotification(
  input: NewOrderNotificationInput
): Promise<SendEmailResult> {
  const c = input.customer;
  const address = c.address
    ? [c.address.line1, c.address.line2, c.address.city, c.address.postalCode, c.address.country]
        .filter(Boolean)
        .map((part) => escapeHtml(part as string))
        .join('<br>')
    : '';
  const detail = (label: string, value: string) =>
    value
      ? `<tr>
           <td style="padding:4px 16px 4px 0;vertical-align:top;color:${BRAND.oslo};white-space:nowrap;">${label}</td>
           <td style="padding:4px 0;vertical-align:top;">${value}</td>
         </tr>`
      : '';
  const html = shell(
    'New order',
    `<p style="margin:0 0 20px 0;color:${BRAND.oslo};font-size:12px;letter-spacing:1px;text-transform:uppercase;">${escapeHtml(input.orderNumber)}</p>
     ${
       input.addressWarning
         ? `<p style="margin:0 0 20px 0;padding:10px 12px;border:1px solid ${BRAND.redcurrent};color:${BRAND.redcurrent};"><strong>Check the address.</strong> ${escapeHtml(input.addressWarning)}</p>`
         : ''
     }
     ${orderTable(input.lines, input.shippingGBP, input.totalGBP, input.currency)}
     <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 0 0;border-collapse:collapse;">
       ${detail('Name', escapeHtml(c.name ?? ''))}
       ${detail('Email', escapeHtml(c.email ?? ''))}
       ${detail('Phone', escapeHtml(c.phone ?? ''))}
       ${detail('Ship to', address)}
     </table>
     ${
       input.dashboardUrl
         ? `<p style="margin:28px 0 0 0;"><a href="${escapeHtml(input.dashboardUrl)}" style="color:${BRAND.redcurrent};">View payment in Stripe</a></p>`
         : ''
     }`
  );
  return send({
    to: STUDIO_INBOX,
    subject: `New order ${input.orderNumber}${c.name ? ` from ${c.name}` : ''}${
      input.addressWarning ? ' (check address)' : ''
    }`,
    html,
    // Reply goes straight to the buyer.
    replyTo: c.email ?? undefined,
  });
}

// ── Shipping confirmation ─────────────────────────────────────
export interface ShippingConfirmationInput {
  to?: string | null;
  orderNumber: string;
  carrier?: string | null;
  trackingNumber?: string | null;
  /** International (DAP) orders: a reminder that import charges are due on delivery. */
  importNotice?: string | null;
}

export async function sendShippingConfirmation(
  input: ShippingConfirmationInput
): Promise<SendEmailResult> {
  if (!input.to) {
    console.warn('[email] no recipient for shipping notice', input.orderNumber);
    return { ok: false, error: 'no recipient' };
  }
  // "Tracking (Other)" tells the customer nothing, so that one goes unnamed.
  const carrier = input.carrier === 'other' ? '' : carrierLabel(input.carrier);
  const trackUrl = trackingUrl(input.carrier, input.trackingNumber);
  const tracking = input.trackingNumber
    ? `<p>Tracking${carrier ? ` (${escapeHtml(carrier)})` : ''}:
        <strong>${escapeHtml(input.trackingNumber)}</strong></p>${
          trackUrl
            ? `<p style="margin:20px 0 0 0;"><a href="${escapeHtml(trackUrl)}" style="color:${BRAND.redcurrent};">Track your parcel</a></p>`
            : ''
        }`
    : '';
  const html = shell(
    'Your order is on its way',
    `<p>Order <strong>${escapeHtml(input.orderNumber)}</strong> has shipped.</p>${tracking}${importNoticeHtml(input.importNotice)}`
  );
  return send({ to: input.to, subject: `Your Cinque order has shipped`, html });
}

// ── Refund confirmation ───────────────────────────────────────
export type RefundConfirmationInput = Omit<OrderConfirmationInput, 'importNotice'>;

/** Tells the buyer their order has been refunded in full. */
export async function sendRefundConfirmation(
  input: RefundConfirmationInput
): Promise<SendEmailResult> {
  if (!input.to) {
    console.warn('[email] no recipient for refund', input.orderNumber);
    return { ok: false, error: 'no recipient' };
  }
  // Nothing is being made or sent now, so no lead times; and a bespoke line's
  // notes are the workshop's own, so notes stay out altogether.
  const lines = input.lines.map((l) => ({
    ...l,
    leadTime: l.madeToOrder ? 'Made to order' : undefined,
    notes: undefined,
  }));
  const html = shell(
    'Your order has been refunded',
    `<p style="margin:0 0 4px 0;">Refund confirmed.</p>
     <p style="margin:0 0 20px 0;color:${BRAND.oslo};font-size:12px;letter-spacing:1px;text-transform:uppercase;">${escapeHtml(input.orderNumber)}</p>
     ${orderTable(lines, input.shippingGBP, input.totalGBP, input.currency, 'Total refunded')}
     <p style="margin:28px 0 0 0;">We&rsquo;ve refunded your order in full to your original payment method. It usually takes 5&ndash;10 working days to appear, depending on your bank.</p>
     <p style="margin:20px 0 0 0;">If you have any questions, just reply to this email.</p>`
  );
  return send({
    to: input.to,
    subject: `Your Cinque refund ${input.orderNumber}`,
    html,
    replyTo: STUDIO_INBOX,
  });
}

export interface PartialRefundInput {
  to?: string | null;
  orderNumber: string;
  /** This refund, in pence. */
  refundGBP: number;
  /** Refunded on this order before now, in pence. */
  earlierGBP: number;
  orderTotalGBP: number;
  currency: string;
}

/**
 * Tells the buyer part of their order has been refunded. Amounts only: Stripe
 * doesn't say which piece a partial refund is for, so none is named.
 */
export async function sendPartialRefundConfirmation(
  input: PartialRefundInput
): Promise<SendEmailResult> {
  if (!input.to) {
    console.warn('[email] no recipient for refund', input.orderNumber);
    return { ok: false, error: 'no recipient' };
  }
  const amount = money(input.refundGBP, input.currency);
  const row = (label: string, value: string) => `<tr>
         <td style="padding:12px 0;border-bottom:1px solid ${BRAND.cloud};">${label}</td>
         <td style="padding:12px 0;border-bottom:1px solid ${BRAND.cloud};text-align:right;white-space:nowrap;">${value}</td>
       </tr>`;
  const html = shell(
    'You have a refund',
    `<p style="margin:0 0 4px 0;">Refund confirmed.</p>
     <p style="margin:0 0 20px 0;color:${BRAND.oslo};font-size:12px;letter-spacing:1px;text-transform:uppercase;">${escapeHtml(input.orderNumber)}</p>
     <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;">
       ${row('Order total', money(input.orderTotalGBP, input.currency))}
       ${input.earlierGBP > 0 ? row('Refunded earlier', money(input.earlierGBP, input.currency)) : ''}
       <tr>
         <td style="padding:16px 0 0 0;font-weight:700;">This refund</td>
         <td style="padding:16px 0 0 0;text-align:right;font-weight:700;white-space:nowrap;">${amount}</td>
       </tr>
     </table>
     <p style="margin:28px 0 0 0;">We&rsquo;ve refunded ${amount} to your original payment method. It usually takes 5&ndash;10 working days to appear, depending on your bank.</p>
     <p style="margin:20px 0 0 0;">If you have any questions, just reply to this email.</p>
     <p style="margin:20px 0 0 0;color:${BRAND.oslo};font-size:12px;line-height:18px;">Our returns policy: <a href="${absoluteUrl('/shipping')}" style="color:inherit;">Shipping &amp; Returns</a>.</p>`
  );
  return send({
    to: input.to,
    subject: `Your Cinque refund ${input.orderNumber}`,
    html,
    replyTo: STUDIO_INBOX,
  });
}

// ── Contact form ──────────────────────────────────────────────
/** Where public contact-form enquiries are delivered. */
export const CONTACT_RECIPIENT = STUDIO_INBOX;

export interface ContactMessageInput {
  name: string;
  email: string;
  message: string;
  phone?: string;
  country?: string;
  /** Rings: the size(s) as the visitor wrote them, e.g. "UK N and UK T". */
  ringSize?: string;
  /** Answers to the Admin-defined contact form fields, in form order. */
  details?: Array<{ label: string; value: string }>;
}

export async function sendContactMessage(
  input: ContactMessageInput
): Promise<SendEmailResult> {
  const line = (label: string, value?: string) =>
    value ? `<p><strong>${label}:</strong> ${escapeHtml(value)}</p>` : '';
  const html = shell(
    'New enquiry via cinque.studio',
    `<p><strong>From:</strong> ${escapeHtml(input.name)} &lt;${escapeHtml(input.email)}&gt;</p>
     ${line('Phone', input.phone)}
     ${line('Country', input.country)}
     ${line('Ring size', input.ringSize)}
     ${(input.details ?? []).map((d) => line(escapeHtml(d.label), d.value)).join('')}
     <p style="white-space:pre-wrap;">${escapeHtml(input.message)}</p>`
  );
  // reply-to the visitor so Cindy can respond directly from her inbox.
  return send({
    to: CONTACT_RECIPIENT,
    subject: `Cinque enquiry from ${input.name}${input.country ? ` (${input.country})` : ''}`,
    html,
    replyTo: input.email,
  });
}

// ── Internal low-stock alert ──────────────────────────────────
export interface LowStockAlertInput {
  items: Array<{ productTitle: string; sku: string; remaining: number; threshold: number }>;
}

export async function sendLowStockAlert(
  input: LowStockAlertInput
): Promise<SendEmailResult> {
  if (input.items.length === 0) return { ok: true };
  const to = serverEnv.OPS_ALERT_EMAIL;
  if (!to) {
    console.info('[email] OPS_ALERT_EMAIL not set — skipping low-stock alert');
    return { ok: false, error: 'no ops recipient' };
  }
  const rows = input.items
    .map(
      (i) =>
        `<tr>
          <td style="padding:4px 0;">${escapeHtml(i.productTitle)} <span style="color:${BRAND.oslo};">(${escapeHtml(i.sku)})</span></td>
          <td style="padding:4px 0;text-align:right;">${i.remaining} left (≤ ${i.threshold})</td>
        </tr>`
    )
    .join('');
  const html = shell(
    'Low stock — restock needed',
    `<table style="width:100%;border-collapse:collapse;">${rows}</table>`
  );
  return send({ to, subject: `Cinque: ${input.items.length} item(s) low on stock`, html });
}

// ── Unpaid checkout reminder ──────────────────────────────────
export interface CartReminderInput {
  to: string;
  lines: OrderConfirmationInput['lines'];
  /** Puts the same items back in their cart and opens checkout. */
  restoreUrl: string;
  unsubscribeUrl: string;
  /** One-click unsubscribe for mail clients (RFC 8058). */
  unsubscribeApiUrl: string;
}

/**
 * The one reminder after a checkout expires unpaid, written as a short note
 * from the studio: what they chose, a link back, an invitation to reply with
 * questions, and how to stop these. No discount, no other products, nothing
 * that makes it a sales email.
 */
export async function sendCartReminder(input: CartReminderInput): Promise<SendEmailResult> {
  const button = `<a href="${escapeHtml(input.restoreUrl)}" style="display:inline-block;padding:12px 20px;background:${BRAND.graphite};color:${BRAND.cararra};font-family:${BRAND.font};font-size:14px;text-decoration:none;">Return to checkout</a>`;
  // Signed by whoever the email comes from ("Cindy <…>"), so it reads as a
  // note from a person; replies go straight to them.
  const sender = /^\s*"?([^"<]+?)"?\s*</.exec(serverEnv.EMAIL_FROM ?? '')?.[1] ?? 'The Cinque studio';
  const titles = [...new Set(input.lines.map((l) => l.title))];
  const what = titles.length === 1 ? `Your ${titles[0]} is` : 'Your pieces are';
  // Until the Christmas cut-off passes, the note opens with it; afterwards it
  // falls back to the everyday opening rather than quoting a past deadline.
  const opening =
    Date.now() <= CHRISTMAS_CUTOFF.getTime()
      ? `I wanted to send a quick note as we approach the holiday season. Because our made-to-order pieces take 8 weeks to craft, our cut-off date for Christmas orders is ${CHRISTMAS_CUTOFF_LABEL}. Here’s what you picked:`
      : 'You started checking out but didn’t quite get to the end, so here’s what you picked, in case you’d like to come back to it.';
  const html = shell(
    'Still in your cart',
    `<p style="margin:0 0 16px 0;">Hi,</p>
     <p style="margin:0 0 20px 0;">${opening}</p>
     <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;">
       ${lineRows(input.lines, 'gbp')}
     </table>
     <p style="margin:24px 0 0 0;">${button}</p>
     <p style="margin:24px 0 0 0;">If anything’s holding you back, whether it’s the size, an engraving or just a question about how a piece is made, reply to this email. It comes straight to me, and I’m always happy to help. You can also find us on <a href="https://www.instagram.com/cinque.made" style="color:${BRAND.graphite};">Instagram</a>.</p>
     <p style="margin:20px 0 0 0;">${escapeHtml(sender)}<br><span style="color:${BRAND.oslo};">Cinque</span></p>`,
    `You’re receiving this because you entered this address at checkout on cinque.studio. <a href="${escapeHtml(input.unsubscribeUrl)}" style="color:${BRAND.oslo};">Unsubscribe from our mailing list</a>`
  );
  return send({
    to: input.to,
    subject: `${what} still in your cart`,
    html,
    headers: [
      { Name: 'List-Unsubscribe', Value: `<${input.unsubscribeApiUrl}>` },
      { Name: 'List-Unsubscribe-Post', Value: 'List-Unsubscribe=One-Click' },
    ],
  });
}
