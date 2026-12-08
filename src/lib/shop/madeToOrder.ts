/**
 * Made-to-order pieces — the single source for their wording and limits.
 *
 * A variant switched to "Made to order" in the Studio is sold regardless of
 * stock (it is never stock-tracked), and the customer types their own size.
 * Made-to-order rings can also carry a paid engraving and free-text notes.
 * A size with Allow Backorder on and no stock left is quoted the same lead
 * time (backorderLine), and a product can replace either line's wording.
 * The PDP, cart, checkout API, Stripe and both order emails all read from here.
 */

export const MADE_TO_ORDER_LEAD_TIME = '8–12 weeks';

/**
 * The studio's own target for a made-to-order piece: shipped this many weeks
 * after payment. Internal only (the Admin's Orders table counts down to it),
 * kept inside the lead time customers are quoted.
 */
export const MAKING_TARGET_WEEKS = 6;

/**
 * Last moment for Christmas made-to-order orders: end of 6 November (UK
 * time, GMT by then). The checkout reminder email quotes it until it passes,
 * then drops it. (The site's banner is an Admin announcement with its own
 * wording and end time: keep the two dates in step.)
 */
export const CHRISTMAS_CUTOFF = new Date('2026-11-06T23:59:59Z');

/** The cut-off as written to customers: "6 November". */
export const CHRISTMAS_CUTOFF_LABEL = CHRISTMAS_CUTOFF.toLocaleDateString('en-GB', {
  day: 'numeric',
  month: 'long',
  timeZone: 'Europe/London',
});

/** The PDP, cart and order-email line for a made-to-order piece. */
export const MADE_TO_ORDER_LINE = `Ships in ${MADE_TO_ORDER_LEAD_TIME}`;

/**
 * A product's own made-to-order message, set in the Admin ("Made-to-order
 * message"), replaces MADE_TO_ORDER_LINE on that product's made-to-order
 * sizes: on the PDP, in the cart, at checkout and in the order emails.
 */
export function madeToOrderLine(message?: string | null): string {
  return message?.trim() || MADE_TO_ORDER_LINE;
}

/** The line for a backordered size: Allow Backorder on, and none left in stock. */
export const BACKORDER_LINE = `Currently out of stock. We’ll make yours to order and ship in ${MADE_TO_ORDER_LEAD_TIME}`;

/** BACKORDER_LINE, or "Currently out of stock." with the product's own message. */
export function backorderLine(message?: string | null): string {
  const own = message?.trim();
  return own ? `Currently out of stock. ${own}` : BACKORDER_LINE;
}

/**
 * Sold beyond its stock: Allow Backorder on and fewer than `quantity` left.
 * Never a made-to-order variant, which isn't stock-tracked.
 */
export function isBackorder(
  v: { madeToOrder?: boolean; allowBackorder?: boolean; stockQuantity?: number },
  quantity = 1
): boolean {
  return !v.madeToOrder && Boolean(v.allowBackorder) && (v.stockQuantity ?? 0) < quantity;
}

/** Longest product-specific made-to-order message (fits Stripe's 1200-char checkout note). */
export const MADE_TO_ORDER_MESSAGE_MAX = 120;

/** Longest custom size a customer can enter, e.g. "UK N (US 6¾)" or "17.5mm". */
export const CUSTOM_SIZE_MAX = 20;

/** Engraving on a made-to-order ring: price per piece (pence) and length. */
export const ENGRAVING_PRICE_PENCE = 3000;
export const ENGRAVING_MAX = 10;
/**
 * What checkout still accepts: carts filled while the limit was 16 (31 October
 * to 10 November 2026) keep their engraving. New ones are capped at
 * ENGRAVING_MAX by the product page's field.
 */
export const ENGRAVING_ACCEPTED_MAX = 16;

/**
 * What can be engraved: letters (accented too), digits, spaces and a few
 * marks. The PDP strips anything else as it's typed; the checkout API rejects
 * it outright.
 */
export const ENGRAVING_PATTERN = /^[\p{L}\p{N} &.,'\-:/+♥]*$/u;

/** Remove characters that can't be engraved (the PDP's live filter). */
export const engravable = (text: string) =>
  [...text].filter((ch) => ENGRAVING_PATTERN.test(ch)).join('');

/** Notes on a made-to-order ring: changes already agreed with the studio. */
export const NOTES_MAX = 200;
export const NOTES_HINT = 'For changes we’ve already agreed together. Something new in mind? Message us first.';

/** A cart or order line, as far as its price breakdown needs. */
export interface PricedLine {
  /** The piece itself, per piece (pence). */
  unitPriceGBP: number;
  quantity: number;
  largeSizeGBP?: number | null;
  engraving?: string | null;
  engravingGBP?: number | null;
}

/** A line's total: the piece plus any larger size and engraving, times quantity (pence). */
export const lineTotalGBP = (l: PricedLine) =>
  (l.unitPriceGBP + (l.largeSizeGBP ?? 0) + (l.engravingGBP ?? 0)) * l.quantity;

/**
 * What a made-to-order ring's price is made of, one row each, for a line with
 * a paid extra: the ring, then its larger size and engraving. Amounts cover
 * the line's quantity, so the rows add up to the line total under them. Null
 * when there's nothing to break down. The cart and both order emails show it.
 */
export function priceRows(l: PricedLine): { label: string; amount: number }[] | null {
  const extras = [
    l.largeSizeGBP ? { label: 'Larger size', amount: l.largeSizeGBP } : null,
    l.engraving ? { label: `Engraving “${l.engraving}”`, amount: l.engravingGBP ?? 0 } : null,
  ].filter((r): r is { label: string; amount: number } => r !== null);
  if (extras.length === 0) return null;
  const times = l.quantity > 1 ? ` × ${l.quantity}` : '';
  return [{ label: 'Ring', amount: l.unitPriceGBP }, ...extras].map((r) => ({
    label: `${r.label}${times}`,
    amount: r.amount * l.quantity,
  }));
}
