import { RETURN_LABEL_ESTIMATE } from '@/lib/shop/shipping';

/**
 * Returns & exchanges copy, shared by /shipping (prose and FAQ structured
 * data, which must match word for word), checkout, the order email, the PDP
 * and llms.txt. Change the policy here and every place follows.
 */

export const RETURNS_EMAIL = 'cindy@cinque.studio';

/**
 * One short paragraph of a policy section, under its own small bold
 * subtitle. `link` wraps the first occurrence of its text in the paragraph.
 */
export interface PolicyBlock {
  label?: string;
  text: string;
  link?: { text: string; href: string };
}

/** A section's blocks as one plain answer, for FAQ structured data. */
export const policyText = (blocks: readonly PolicyBlock[]) => blocks.map((b) => b.text).join(' ');

export const RETURNS_IN_STOCK: PolicyBlock[] = [
  {
    text: 'We’re a small independent studio and we want you to love what you wear.',
  },
  {
    label: 'Time to return',
    text: 'If an in-stock piece isn’t quite right, you have 14 days from delivery to tell us you’d like to return it, and another 14 days after that to send it back.',
  },
  {
    label: 'Condition',
    text: 'Please return it unworn, in its original condition and packaging. Trying it on as you would in a shop is fine. If it arrives back worn or marked, we may deduct the cost of cleaning or restoring it; we’ll always send you photos and explain first.',
  },
];

export const RETURNS_MADE_TO_ORDER: PolicyBlock[] = [
  {
    label: 'Made for you',
    text: 'Made-to-order, bespoke, personalised (e.g. engraved) and resized pieces are made specially for you, so we can’t accept returns or exchanges for a change of mind, including if the wrong size was ordered.',
  },
  {
    label: 'Unsure of your size?',
    text: 'Check our ring size chart or email us before ordering. We’re always happy to help.',
    link: { text: 'ring size chart', href: '/ring-size-chart' },
  },
  {
    label: 'Faulty pieces',
    text: 'If a piece is faulty, your rights are not affected (see Faulty items below).',
  },
];

export const EXCHANGES: PolicyBlock[] = [
  {
    text: 'Would you like a different size or piece instead? We’re happy to exchange in-stock pieces within the same 14-day window.',
  },
  {
    label: 'Postage',
    text: 'You cover the return postage (see How to return below) and we ship your replacement free of charge.',
  },
  {
    label: 'Price difference',
    text: 'If the new piece costs more or less, you simply pay or receive the difference. No other fees are deducted.',
  },
  {
    label: 'Outside the UK',
    text: 'Your local customs office may charge import duty again on the replacement.',
  },
];

export const RETURNS_HOW: PolicyBlock[] = [
  {
    text: `Email ${RETURNS_EMAIL} with your order number and we’ll walk you through it.`,
    link: { text: RETURNS_EMAIL, href: `mailto:${RETURNS_EMAIL}` },
  },
  {
    label: 'In the UK',
    text: 'Send your piece back using a tracked, insured service, as it stays your responsibility until it reaches us (or ask us for a prepaid label and we’ll deduct its cost).',
  },
  {
    label: 'Outside the UK',
    text: `Cross-border jewellery returns need specific customs paperwork, and if it’s filled in incorrectly the parcel can be delayed or charged extra fees. To make this easy, we’ll email you a prepaid, insured UPS return label with the paperwork done. Its cost is deducted from your refund (around ${RETURN_LABEL_ESTIMATE} for silver pieces), and we’ll always confirm the exact amount before sending it.`,
  },
];

export const RETURNS_REFUNDS: PolicyBlock[] = [
  {
    label: 'Timing',
    text: 'Once your return reaches us, we’ll refund your original payment method within 14 days.',
  },
  {
    label: 'What we refund',
    text: 'The item price, plus your original delivery charge if you return your entire order, minus any return label we provided.',
  },
  {
    label: 'Card & shop fees',
    text: 'Online card and shop fees (around 5%) aren’t returned to us when we refund an order, so we deduct 5% from change-of-mind refunds. This never applies to exchanges or faulty items.',
  },
  {
    label: 'Import duties',
    text: 'We can’t refund import duties or taxes paid on delivery, though you may be able to reclaim them from your local customs office.',
  },
];

export const RETURNS_FAULTY: PolicyBlock[] = [
  {
    text: 'If any piece (in-stock or made for you) arrives damaged or develops a fault, email us with photos and we’ll put it right.',
  },
  {
    label: 'Return postage',
    text: 'We’ll send you a prepaid return label at our cost.',
  },
  {
    label: 'Your options',
    text: 'Within 30 days of delivery, you can choose a full refund with no deductions. After 30 days, we’ll repair or replace it, or refund you if we can’t. This doesn’t affect your legal (statutory) rights.',
  },
];

/** One-line summaries for checkout, the order email and the PDP. */
export const RETURNS_SHORT_IN_STOCK =
  'In-stock pieces can be returned or exchanged within 14 days; refunds have 5% card and shop fees and any return label deducted.';
export const RETURNS_SHORT_MADE_TO_ORDER =
  'Made-to-order, bespoke, personalised and resized pieces can’t be returned or exchanged unless faulty.';
