import { stripBold } from '@/lib/boldMarks';
import { RETURN_LABEL_ESTIMATE } from '@/lib/shop/shipping';

/**
 * Returns & exchanges copy, shared by /shipping (prose and FAQ structured
 * data, which must match word for word), checkout, the order email, the PDP
 * and llms.txt. Change the policy here and every place follows.
 */

export const RETURNS_EMAIL = 'cindy@cinque.studio';

/**
 * One policy group under an optional bold subtitle, broken into short
 * paragraphs and/or scannable bullets for mobile readability. `link` wraps the
 * first occurrence of its text.
 */
export interface PolicyBlock {
  label?: string;
  paragraphs?: string[];
  bullets?: { term?: string; text: string }[];
  link?: { text: string; href: string };
}

/** One block as plain text, for FAQ structured data. */
export function blockText(b: PolicyBlock): string {
  const parts: string[] = [];
  // Same order as the page renders them: item lines, then paragraphs.
  if (b.bullets?.length) {
    parts.push(...b.bullets.map((item) => (item.term ? `${item.term}: ${item.text}` : item.text)));
  }
  if (b.paragraphs?.length) parts.push(...b.paragraphs);
  return stripBold(parts.join(' '));
}

/** A section's blocks as one plain answer, for FAQ structured data. */
export const policyText = (blocks: readonly PolicyBlock[]) =>
  blocks.map(blockText).filter(Boolean).join(' ');

export const RETURNS_INTRO: PolicyBlock = {
  paragraphs: ['We’re a small independent studio and we want you to love what you wear.'],
};

export const RETURNS_IN_STOCK: PolicyBlock = {
  label: 'In-stock pieces',
  paragraphs: [
    'If an in-stock piece isn’t quite right, you have 14 days from delivery to tell us, and another 14 days after that to send it back.',
    'Please return it unworn, in its original condition and packaging (trying it on as you would in a shop is fine). If it comes back worn or marked, we may deduct the cost of cleaning or restoring it. We’ll always send photos and explain first.',
  ],
};

export const RETURNS_MADE_TO_ORDER: PolicyBlock = {
  label: 'Made-to-order & bespoke pieces',
  paragraphs: [
    'Made-to-order, bespoke, personalised (e.g. engraved) and resized pieces are made specially for you, so we can’t accept returns or exchanges for a change of mind, including if the wrong size was ordered.',
    'If you’re unsure of your size, check our ring size chart or email us before ordering. We’re always happy to help. If a piece is faulty, your rights are not affected (see Faulty items below).',
  ],
  link: { text: 'ring size chart', href: '/ring-size-chart' },
};

export const EXCHANGES: PolicyBlock = {
  label: 'Exchanges',
  paragraphs: [
    'Would you like a different size or piece instead? We’re happy to exchange in-stock pieces within the same 14-day window.',
    'You cover the return postage (see How to return & refunds below) and we ship your replacement free of charge. If the new piece costs more or less, you pay or receive the difference, and no other fees are deducted.',
    'Outside the UK, your local customs office may charge import duty again on the replacement.',
  ],
};

export const RETURNS_AND_EXCHANGES: PolicyBlock[] = [
  RETURNS_INTRO,
  RETURNS_IN_STOCK,
  RETURNS_MADE_TO_ORDER,
  EXCHANGES,
];

export const RETURNS_HOW: PolicyBlock[] = [
  {
    paragraphs: [`Email ${RETURNS_EMAIL} with your order number and we’ll walk you through it.`],
    link: { text: RETURNS_EMAIL, href: `mailto:${RETURNS_EMAIL}` },
  },
  {
    label: 'In the UK',
    paragraphs: [
      'Send your piece back using a tracked, insured service, as it stays your responsibility until it reaches us (or ask us for a prepaid label and we’ll deduct its cost).',
    ],
  },
  {
    label: 'Outside the UK',
    paragraphs: [
      'Cross-border jewellery returns need specific customs paperwork, or the parcel can be delayed or charged extra fees.',
      `To make this easy, we’ll email you a prepaid, insured UPS return label with the paperwork done. Its cost is deducted from your refund (around ${RETURN_LABEL_ESTIMATE} for silver pieces), and we’ll confirm the exact amount before sending it.`,
    ],
  },
];

export const RETURNS_REFUNDS: PolicyBlock[] = [
  {
    label: 'Refunds & fees',
    paragraphs: [
      'Once your return reaches us, we’ll refund your original payment method within 14 days. We refund the item price, plus your original delivery charge if you return your entire order, minus any return label we provided.',
      'Because online card and shop fees (around 5%) aren’t returned to us when we refund an order, we deduct 5% from change-of-mind refunds. This never applies to exchanges or faulty items.',
      'We can’t refund import duties or taxes paid on delivery, though you may be able to reclaim them from your local customs office.',
    ],
  },
];

export const RETURNS_HOW_AND_REFUNDS: PolicyBlock[] = [...RETURNS_HOW, ...RETURNS_REFUNDS];

export const RETURNS_FAULTY: PolicyBlock[] = [
  {
    paragraphs: [
      'If any piece (in-stock or made for you) arrives damaged or develops a fault, email us with photos and we’ll put it right. We’ll send you a prepaid return label at our cost.',
      'Within 30 days of delivery, you can choose a full refund with no deductions. After 30 days, we’ll repair or replace it, or refund you if we can’t. Your rights are not affected.',
    ],
  },
];

/** One-line summaries for checkout, the order email and the PDP. */
export const RETURNS_SHORT_IN_STOCK =
  'In-stock pieces can be returned or exchanged within 14 days; refunds have 5% card and shop fees and any return label deducted.';
export const RETURNS_SHORT_MADE_TO_ORDER =
  'Made-to-order, bespoke, personalised and resized pieces can’t be returned or exchanged unless faulty.';
