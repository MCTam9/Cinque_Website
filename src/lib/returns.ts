import { RETURN_LABEL_ESTIMATE } from '@/lib/shop/shipping';

/**
 * Returns & exchanges copy, shared by /shipping (prose and FAQ structured
 * data, which must match word for word), checkout, the order email and
 * llms.txt. Change the policy here and every place follows.
 */

export const RETURNS_EMAIL = 'cindy@cinque.studio';

export const RETURNS_IN_STOCK =
  'We’re a small independent studio and we want you to love what you wear. If an in-stock piece isn’t quite right, you can return it within 14 days of receiving it: just let us know within those 14 days, then send it back within 14 days of telling us. Please return it unworn and in its original condition and packaging — trying it on as you would in a shop is absolutely fine. If a piece comes back worn or marked, we may deduct the cost of restoring it; we’ll always send you photos and explain first.';

/** Split around "ring size chart" so the page can link it. */
export const RETURNS_MADE_TO_ORDER_PARTS = [
  'Made-to-order pieces are made to the size you give us, and bespoke, commissioned, personalised and altered pieces are made just for you, so we can’t take them back or exchange them for a change of mind, including if the size isn’t right. If you’re unsure of your size, check our ',
  'ring size chart',
  ' or email us before ordering — we’re always happy to help. If anything is faulty, your rights are not affected (see Faulty items).',
] as const;
export const RETURNS_MADE_TO_ORDER = RETURNS_MADE_TO_ORDER_PARTS.join('');

export const EXCHANGES =
  'Would you like a different size or piece instead? We’re happy to exchange in-stock pieces within the same 14 days. You cover the return (see below) and we’ll send your new piece at no extra delivery cost. If it costs more or less, we’ll charge or refund the difference; nothing else is deducted. If you’re outside the UK, your customs authority may charge import duty again on the replacement — this is set by them, not us.';

export const RETURNS_INTERNATIONAL = `Sending jewellery across borders means customs paperwork, and if it isn’t filled in just right, the parcel can be held or charged import fees. To save you the hassle, we’ll email you a prepaid, insured UPS return label with the paperwork done. Its cost is deducted from your refund: it’s around ${RETURN_LABEL_ESTIMATE} for our silver pieces, and we’ll confirm the exact amount before we send it.`;

export const RETURNS_FEES =
  'When you buy online, around 5% of the price goes on card and online-shop fees, which we don’t get back when we refund. As a small studio we can’t absorb that, so we deduct 5% from refunds for returned pieces. This doesn’t apply to exchanges or faulty items.';

/** Split around the email address so the page can link it. */
export const RETURNS_HOW_PARTS = [
  'Email ',
  RETURNS_EMAIL,
  ' with your order number and we’ll guide you through it. In the UK, please send it back with a tracked, insured service, as the piece is your responsibility until it reaches us (or ask us for a label, and we’ll deduct its cost). We refund the price you paid, plus the original standard delivery charge if you return your whole order, less 5% for card and shop fees and the cost of any return label we provide. Refunds go back to your original payment method within 14 days of the piece reaching us. We can’t refund import duties or taxes you paid on delivery, but you may be able to reclaim them from your customs authority.',
] as const;
export const RETURNS_HOW = RETURNS_HOW_PARTS.join('');

export const RETURNS_FAULTY =
  'If a piece — in-stock or made for you — arrives damaged or develops a fault, please email us with photos and we’ll put it right. We’ll send you a prepaid return label at our cost. Within 30 days of delivery you’re entitled to a full refund with no deductions; after that we’ll repair or replace it, or refund if we can’t. This doesn’t affect your statutory rights.';

/** One-line summaries for checkout and the order email. */
export const RETURNS_SHORT_IN_STOCK =
  'In-stock pieces can be returned or exchanged within 14 days; refunds have 5% card fees and any return label deducted.';
export const RETURNS_SHORT_MADE_TO_ORDER =
  'Made-to-order and bespoke pieces can’t be returned or exchanged unless faulty.';
