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
  RETURNS_FAULTY,
  RETURNS_HOW,
  RETURNS_IN_STOCK,
  RETURNS_MADE_TO_ORDER,
  RETURNS_REFUNDS,
  policyText,
  type PolicyBlock,
} from '@/lib/returns';

export const metadata: Metadata = {
  title: 'Shipping & Returns',
  description: 'Cinque® shipping costs, destinations, lead times, returns and exchanges.',
  alternates: { canonical: '/shipping' },
};

/**
 * Each section is a few short paragraphs, each under a small bold subtitle.
 * The same blocks build the FAQPage structured data below, so the marked-up
 * answers are always the visible text — Google treats a drift between the
 * two as a structured-data violation.
 *
 * Wording, used the same way across the site: a piece "ships in" its lead
 * time (leaves the studio); delivery is an estimate "after it ships".
 */
const LEAD_TIMES: PolicyBlock[] = [
  { text: 'Every Cinque® piece is made, cast and hallmarked in London.' },
  { label: 'In stock', text: `In-stock pieces ship in ${IN_STOCK_LEAD_TIME}.` },
  {
    label: 'Made to order',
    text: `Made-to-order pieces are made to the size you enter at checkout and ship in ${MADE_TO_ORDER_LEAD_TIME}.`,
  },
  {
    label: 'Commissions',
    text: 'Commissioned pieces take longer; we confirm the timing when you order.',
  },
  {
    label: 'Mixed orders',
    text: 'If your order includes a made-to-order piece, everything ships together in one parcel once it’s ready.',
  },
];

// Built from the same constants checkout charges, so the page can't drift.
const DELIVERY_ESTIMATE: PolicyBlock = {
  label: 'Estimated delivery',
  text: `UK: ${UK_TRANSIT} after it ships. International (UPS): ${INTERNATIONAL_TRANSIT} after it ships. These are estimates, not guarantees; customs checks and carrier delays can occasionally add a few days.`,
};
const DELIVERY_COST: PolicyBlock = {
  label: 'Cost',
  text: `UK delivery is ${formatPence(SHIPPING_RATES.domesticPence)} and international delivery is ${formatPence(SHIPPING_RATES.internationalPence)}, whatever your order’s value.`,
};
const DELIVERY_WHERE: PolicyBlock = {
  label: 'Where we ship',
  text: `${SHIPPING_REACH} ${EU_PAUSE_NOTICE}`,
};
const DELIVERY: PolicyBlock[] = [
  { text: 'Every order is sent tracked and insured, and we email your tracking details when it ships.' },
  DELIVERY_ESTIMATE,
  DELIVERY_COST,
  DELIVERY_WHERE,
];

// Must match importCharges() in lib/shop/shipping.ts (every destination 'buyer').
const DUTIES: PolicyBlock[] = [
  {
    label: 'Not included',
    text: 'For orders outside the UK, our prices and delivery charges don’t include import duties, taxes (such as sales tax, GST or consumption tax) or carrier handling fees.',
  },
  {
    label: 'Who pays',
    text: 'They’re set by your country’s customs authority, collected by the carrier before or on delivery, and paid by the recipient.',
  },
  {
    label: 'How much',
    text: `We can’t predict the exact amount, as it depends on your order’s value and your country’s rules. For a rough estimate, try a calculator such as ${DUTIES_CALCULATOR.name}; the amount you pay is set by customs.`,
    link: { text: DUTIES_CALCULATOR.name, href: DUTIES_CALCULATOR.url },
  },
];

const SECTIONS: { id?: string; title: string; blocks: PolicyBlock[] }[] = [
  { title: 'Making & shipping times', blocks: LEAD_TIMES },
  { title: 'Delivery', blocks: DELIVERY },
  { id: 'duties', title: 'Duties & taxes', blocks: DUTIES },
  { id: 'returns', title: 'Returns: in-stock pieces', blocks: RETURNS_IN_STOCK },
  { title: 'Returns: made-to-order & bespoke pieces', blocks: RETURNS_MADE_TO_ORDER },
  { title: 'Exchanges', blocks: EXCHANGES },
  { title: 'How to return', blocks: RETURNS_HOW },
  { title: 'Refunds & fees', blocks: RETURNS_REFUNDS },
  { title: 'Faulty items', blocks: RETURNS_FAULTY },
];

const FAQ: { question: string; answer: string }[] = [
  { question: 'How long does a Cinque order take to make and ship?', answer: policyText(LEAD_TIMES) },
  { question: 'How long does delivery take?', answer: DELIVERY_ESTIMATE.text },
  { question: 'Which countries does Cinque ship to?', answer: DELIVERY_WHERE.text },
  { question: 'How much does shipping cost?', answer: DELIVERY_COST.text },
  { question: 'Are import duties and taxes included in the price?', answer: policyText(DUTIES) },
  { question: 'Can I return an in-stock piece?', answer: policyText(RETURNS_IN_STOCK) },
  {
    question: 'Can I return a made-to-order or bespoke piece?',
    answer: policyText(RETURNS_MADE_TO_ORDER),
  },
  { question: 'Can I exchange a piece?', answer: policyText(EXCHANGES) },
  { question: 'How do I return an item?', answer: policyText(RETURNS_HOW) },
  { question: 'How do refunds and fees work?', answer: policyText(RETURNS_REFUNDS) },
  { question: 'What if my piece arrives damaged or faulty?', answer: policyText(RETURNS_FAULTY) },
];

const LINK_CLASS = 'underline underline-offset-4 hover:text-redcurrent';

/** A paragraph, with its link (if any) wrapped around the first match. */
function BlockText({ block }: { block: PolicyBlock }): ReactNode {
  const { text, link } = block;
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

      {SECTIONS.map((section) => (
        <section key={section.title} className="flex flex-col gap-[16px]">
          <H3
            as="h2"
            {...(section.id ? { id: section.id } : {})}
            className="scroll-mt-[80px] font-bold"
          >
            {section.title}
          </H3>
          {section.blocks.map((block) => (
            <div key={block.text} className="flex flex-col gap-[2px]">
              {block.label && <P1 className="font-bold">{block.label}</P1>}
              <P1>
                <BlockText block={block} />
              </P1>
            </div>
          ))}
        </section>
      ))}
    </>
  );
}
