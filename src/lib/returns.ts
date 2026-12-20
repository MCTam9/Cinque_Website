import { RETURN_LABEL_ESTIMATE } from '@/lib/shop/shipping';

/**
 * Returns & exchanges copy, shared by /shipping (prose and FAQ structured
 * data, which must match word for word), checkout, the order email and
 * llms.txt. Change the policy here and every place follows.
 */

export const RETURNS_EMAIL = 'cindy@cinque.studio';

export const RETURNS_IN_STOCK =
  'We’re a small independent studio and we want you to love what you wear. If an in-stock piece isn’t quite right, you have 14 days from delivery to tell us you’d like to return it, and another 14 days after that to send it back. Please return it unworn, in its original condition and packaging. Trying it on as you would in a shop is fine. If a piece arrives back worn or marked, we may deduct the cost of cleaning or restoring it; we’ll always send you photos and explain first.';

/** Split around "ring size chart" so the page can link it. */
export const RETURNS_MADE_TO_ORDER_PARTS = [
  'Made-to-order, bespoke, personalised (e.g. engraved) and resized pieces are made specially for you, so we can’t accept returns or exchanges for a change of mind (including if the wrong size was ordered). If you’re unsure of your size, check our ',
  'ring size chart',
  ' or email us before ordering. We’re always happy to help. If a piece is faulty, your rights are not affected (see Faulty items below).',
] as const;
export const RETURNS_MADE_TO_ORDER = RETURNS_MADE_TO_ORDER_PARTS.join('');

export const EXCHANGES =
  'Would you like a different size or piece instead? We’re happy to exchange in-stock pieces within the same 14-day window. You cover the return postage (see How to return below) and we’ll ship your replacement free of charge. If the new piece costs more or less, you simply pay or receive the difference. No other fees are deducted. Outside the UK, your local customs office may charge import duty again on the replacement.';

/** Split around the email address so the page can link it. */
export const RETURNS_HOW_INTRO_PARTS = [
  'Email ',
  RETURNS_EMAIL,
  ' with your order number and we’ll walk you through it.',
] as const;
export const RETURNS_HOW_INTRO = RETURNS_HOW_INTRO_PARTS.join('');

export const RETURNS_UK =
  'Send your piece back using a tracked, insured service, as it stays your responsibility until it reaches us (or ask us for a prepaid label and we’ll deduct its cost).';

export const RETURNS_INTERNATIONAL = `Cross-border jewellery returns require specific customs paperwork. If it’s filled in incorrectly, the parcel can be delayed or charged extra fees. To make this easy, we’ll email you a prepaid, insured UPS return label with the paperwork completed. Its cost is deducted from your refund (around ${RETURN_LABEL_ESTIMATE} for silver pieces); we’ll always confirm the exact amount before sending the label.`;

export const RETURNS_HOW = `${RETURNS_HOW_INTRO} In the UK: ${RETURNS_UK} Outside the UK: ${RETURNS_INTERNATIONAL}`;

export const RETURNS_REFUNDS =
  'Once your return reaches us, we’ll refund you to your original payment method within 14 days. We refund the item price (plus your original delivery charge if you return your entire order), minus any return label we provided. Because online card and shop fees (around 5%) aren’t returned to us when we refund an order, we deduct 5% on change-of-mind refunds. This never applies to exchanges or faulty items. We can’t refund import duties or taxes paid on delivery, though you may be able to reclaim them from your local customs office.';

export const RETURNS_FAULTY =
  'If any piece (in-stock or made for you) arrives damaged or develops a fault, email us with photos and we’ll put it right. We’ll send you a prepaid return label at our cost. Within 30 days of delivery, you can choose a full refund with no deductions; after 30 days, we’ll repair or replace it, or refund you if we can’t. This doesn’t affect your legal (statutory) rights.';

/** One-line summaries for checkout and the order email. */
export const RETURNS_SHORT_IN_STOCK =
  'In-stock pieces can be returned or exchanged within 14 days; refunds have 5% card and shop fees and any return label deducted.';
export const RETURNS_SHORT_MADE_TO_ORDER =
  'Made-to-order, bespoke, personalised and resized pieces can’t be returned or exchanged unless faulty.';
