import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import JsonLd from '@/components/JsonLd';
import { H1, H3, P1, P2 } from '@/components/typography';
import {
  DUTIES_CALCULATOR,
  EU_PAUSE_NOTICE,
  INTERNATIONAL_TRANSIT,
  IN_STOCK_LEAD_TIME,
  SHIPPING_RATES,
  SHIPPING_REACH,
  UK_TRANSIT,
  formatPence,
} from '@/lib/shop/shipping';
import { MADE_TO_ORDER_LEAD_TIME } from '@/lib/shop/madeToOrder';
import {
  EXCHANGES,
  RETURNS_AND_EXCHANGES,
  RETURNS_FAULTY,
  RETURNS_HOW,
  RETURNS_HOW_AND_REFUNDS,
  RETURNS_IN_STOCK,
  RETURNS_MADE_TO_ORDER,
  RETURNS_REFUNDS,
  blockText,
  policyText,
  type PolicyBlock,
} from '@/lib/returns';

export const metadata: Metadata = {
  title: 'Shipping & Returns',
  description: 'Cinque® shipping costs, destinations, lead times, returns and exchanges.',
  alternates: { canonical: '/shipping' },
};

/**
 * Each section uses short mobile-friendly paragraphs and scannable bullets
 * under purposeful bold subtitles. The same blocks build the FAQPage structured
 * data below, so marked-up answers always match the visible text word for word.
 *
 * Wording, used the same way across the site: a piece "ships in" its lead
 * time (leaves the studio); delivery is an estimate "after it ships".
 */
const SHIPPING_MAKING: PolicyBlock = {
  label: 'Shipping times',
  bullets: [
    { term: 'In stock', text: `Ships in ${IN_STOCK_LEAD_TIME}.` },
    {
      term: 'Made to order',
      text: `Ships in ${MADE_TO_ORDER_LEAD_TIME} (made to the size you enter at checkout).`,
    },
    { term: 'Bespoke commissions', text: 'Take longer; we confirm the timing when you order.' },
    {
      term: 'Mixed orders',
      text: 'If your order includes a made-to-order piece, everything ships together once ready.',
    },
  ],
};

// Built from the same constants checkout charges, so the page can't drift.
const SHIPPING_DELIVERY_AND_COST: PolicyBlock = {
  label: 'Delivery & cost',
  bullets: [
    {
      term: 'UK',
      text: `${formatPence(SHIPPING_RATES.domesticPence)}, estimated ${UK_TRANSIT} after it ships.`,
    },
    {
      term: 'International',
      text: `${formatPence(SHIPPING_RATES.internationalPence)}, estimated ${INTERNATIONAL_TRANSIT} after it ships.`,
    },
  ],
  paragraphs: [
    'Delivery rates apply whatever your order’s value. Transit times are estimates, not guarantees; customs checks and carrier delays can occasionally add a few days.',
  ],
};

const SHIPPING_WHERE: PolicyBlock = {
  label: 'Where we ship',
  paragraphs: [SHIPPING_REACH, EU_PAUSE_NOTICE],
};

const SHIPPING_AND_DELIVERY: PolicyBlock[] = [
  {
    paragraphs: [
      'Every Cinque® piece is made, cast and hallmarked in London. All orders are sent tracked and insured, and we email your tracking details when your parcel ships.',
    ],
  },
  SHIPPING_MAKING,
  SHIPPING_DELIVERY_AND_COST,
  SHIPPING_WHERE,
];

// Must match importCharges() in lib/shop/shipping.ts (every destination 'buyer').
const DUTIES: PolicyBlock[] = [
  {
    paragraphs: [
      'For orders outside the UK, our prices and delivery charges don’t include import duties, taxes (such as sales tax, GST or consumption tax) or carrier handling fees.',
      'They’re set by your country’s customs authority, collected by the carrier before or on delivery, and paid by the recipient.',
      `We can’t predict the exact amount, as it depends on your order’s value and your country’s rules. For a rough estimate, try a calculator such as ${DUTIES_CALCULATOR.name}; the amount you pay is set by customs.`,
    ],
    link: { text: DUTIES_CALCULATOR.name, href: DUTIES_CALCULATOR.url },
  },
];

const SECTIONS: { id?: string; title: string; blocks: PolicyBlock[] }[] = [
  { title: 'Shipping & delivery', blocks: SHIPPING_AND_DELIVERY },
  { id: 'duties', title: 'Duties & taxes', blocks: DUTIES },
  { id: 'returns', title: 'Returns & exchanges', blocks: RETURNS_AND_EXCHANGES },
  { title: 'How to return & refunds', blocks: RETURNS_HOW_AND_REFUNDS },
  { title: 'Faulty items', blocks: RETURNS_FAULTY },
];

const FAQ: { question: string; answer: string }[] = [
  {
    question: 'How long does a Cinque order take to make and ship?',
    answer: blockText(SHIPPING_MAKING),
  },
  {
    question: 'How much does shipping cost, and how long does delivery take?',
    answer: blockText(SHIPPING_DELIVERY_AND_COST),
  },
  { question: 'Which countries does Cinque ship to?', answer: blockText(SHIPPING_WHERE) },
  { question: 'Are import duties and taxes included in the price?', answer: policyText(DUTIES) },
  { question: 'Can I return an in-stock piece?', answer: blockText(RETURNS_IN_STOCK) },
  {
    question: 'Can I return a made-to-order or bespoke piece?',
    answer: blockText(RETURNS_MADE_TO_ORDER),
  },
  { question: 'Can I exchange a piece?', answer: blockText(EXCHANGES) },
  { question: 'How do I return an item?', answer: policyText(RETURNS_HOW) },
  { question: 'How do refunds and fees work?', answer: policyText(RETURNS_REFUNDS) },
  { question: 'What if my piece arrives damaged or faulty?', answer: policyText(RETURNS_FAULTY) },
];

const LINK_CLASS = 'underline underline-offset-4 hover:text-redcurrent';

/** Render a paragraph, wrapping `link.text` when present. */
function LinkedText({
  text,
  link,
}: {
  text: string;
  link?: { text: string; href: string };
}): ReactNode {
  const at = link ? text.indexOf(link.text) : -1;
  if (!link || at < 0) return text;
  const anchor = link.href.startsWith('/') ? (
    <Link href={link.href} className={LINK_CLASS}>
      {link.text}
    </Link>
  ) : (
    <a
      href={link.href}
      className={LINK_CLASS}
      {...(link.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {link.text}
    </a>
  );
  return (
    <>
      {text.slice(0, at)}
      {anchor}
      {text.slice(at + link.text.length)}
    </>
  );
}

export default function ShippingPage() {
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: FAQ.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: { '@type': 'Answer', text: f.answer },
          })),
        }}
      />
      <H1>Shipping &amp; Returns</H1>
      <P2 className="text-oslo">Last updated: December 2026</P2>

      {SECTIONS.map((section, idx) => (
        <section
          key={section.title}
          className={`flex flex-col gap-[16px] ${idx > 0 ? 'border-t border-cloud pt-[24px]' : ''}`}
        >
          <H3
            as="h2"
            {...(section.id ? { id: section.id } : {})}
            className="!mt-0 scroll-mt-[80px] font-bold"
          >
            {section.title}
          </H3>
          {section.blocks.map((block, blockIdx) => (
            <div key={block.label ?? blockIdx} className="flex flex-col gap-[8px]">
              {block.label && <P1 className="font-bold">{block.label}</P1>}
              {block.bullets && (
                <ul className="type-p1 space-y-[6px] text-graphite">
                  {block.bullets.map((item) => (
                    <li key={item.term ?? item.text}>
                      {item.term && `${item.term}: `}
                      <LinkedText text={item.text} link={block.link} />
                    </li>
                  ))}
                </ul>
              )}
              {block.paragraphs?.map((text) => (
                <P1 key={text}>
                  <LinkedText text={text} link={block.link} />
                </P1>
              ))}
            </div>
          ))}
        </section>
      ))}
    </>
  );
}
