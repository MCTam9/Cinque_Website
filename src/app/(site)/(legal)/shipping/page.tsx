import type { Metadata } from 'next';
import Link from 'next/link';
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
  RETURNS_EMAIL,
  RETURNS_FAULTY,
  RETURNS_HOW,
  RETURNS_HOW_INTRO_PARTS,
  RETURNS_INTERNATIONAL,
  RETURNS_IN_STOCK,
  RETURNS_MADE_TO_ORDER,
  RETURNS_MADE_TO_ORDER_PARTS,
  RETURNS_REFUNDS,
  RETURNS_UK,
} from '@/lib/returns';

export const metadata: Metadata = {
  title: 'Shipping & Returns',
  description: 'Cinque® shipping costs, destinations, lead times, returns and exchanges.',
  alternates: { canonical: '/shipping' },
};

/**
 * Plain-text mirror of the sections below, for FAQPage structured data.
 *
 * These are the questions people actually ask an answer engine about a small
 * jewellery brand ("do they ship to the US", "what's the return window"), and
 * marking them up is what lets the answer be quoted with attribution.
 *
 * Each `answer` MUST stay in step with the prose it mirrors — Google requires
 * the marked-up answer to be visible on the page, and a drift between the two
 * is a structured-data violation.
 */
// Built from the same constants checkout charges, so the page can't drift.
const SHIPPING_COSTS = `UK delivery is ${formatPence(SHIPPING_RATES.domesticPence)} and international delivery is ${formatPence(SHIPPING_RATES.internationalPence)}.`;

// Shared by the FAQ and the prose below, like SHIPPING_COSTS.
const DESTINATIONS = `${SHIPPING_REACH} Orders are sent by a tracked, insured service. Once dispatched, UK orders usually arrive within ${UK_TRANSIT} and international orders (UPS) within ${INTERNATIONAL_TRANSIT}. We email your tracking details when your order ships.`;

// Must match importCharges() in lib/shop/shipping.ts (every destination 'buyer').
const DUTIES = 'For orders outside the United Kingdom, our prices and delivery charges do not include import duties, taxes (such as sales tax, GST or consumption tax) or carrier handling fees. These are set by the customs authority of the destination country, collected by the carrier or postal service before or on delivery, and are the recipient’s responsibility. We cannot predict the exact amount, as it depends on the value of your order and your country’s rules; please check with your local customs authority before ordering. For returns from outside the UK, see How to return below.';

const LEAD_TIMES = `Cinque® pieces are individually made, cast and hallmarked in London. In-stock pieces are typically dispatched within ${IN_STOCK_LEAD_TIME}. Made-to-order pieces are made to the size you enter at checkout and are dispatched within ${MADE_TO_ORDER_LEAD_TIME}. Commissioned pieces have longer lead times, which are confirmed at the time of order. If your order includes a made-to-order piece, everything is sent together in one parcel once it is ready.`;

// Returns copy lives in lib/returns.ts, shared with checkout and emails.

const FAQ: { question: string; answer: string }[] = [
  {
    question: 'How long does a Cinque order take to make and dispatch?',
    answer: LEAD_TIMES,
  },
  {
    question: 'Which countries does Cinque ship to?',
    answer: `${DESTINATIONS} ${EU_PAUSE_NOTICE}`,
  },
  {
    question: 'How much does shipping cost?',
    answer: SHIPPING_COSTS,
  },
  {
    question: 'Are import duties and taxes included in the price?',
    answer: DUTIES,
  },
  { question: 'Can I return an in-stock piece?', answer: RETURNS_IN_STOCK },
  { question: 'Can I return a made-to-order or bespoke piece?', answer: RETURNS_MADE_TO_ORDER },
  { question: 'Can I exchange a piece?', answer: EXCHANGES },
  { question: 'How do I return an item?', answer: RETURNS_HOW },
  { question: 'How do international returns work?', answer: RETURNS_INTERNATIONAL },
  { question: 'How do refunds and fees work?', answer: RETURNS_REFUNDS },
  { question: 'What if my piece arrives damaged or faulty?', answer: RETURNS_FAULTY },
];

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

      <H3 as="h2" className="font-bold">Processing &amp; lead times</H3>
      <P1>{LEAD_TIMES}</P1>

      <H3 as="h2" className="font-bold">Destinations &amp; delivery</H3>
      <P1>{DESTINATIONS}</P1>
      <P1>{EU_PAUSE_NOTICE}</P1>

      <H3 as="h2" className="font-bold">Shipping costs</H3>
      <P1>{SHIPPING_COSTS}</P1>

      <H3 as="h2" id="duties" className="scroll-mt-[80px] font-bold">
        Duties &amp; taxes
      </H3>
      <P1>{DUTIES}</P1>
      <P1>
        For a rough estimate before you order, you can use a third-party calculator such as{' '}
        <a
          href={DUTIES_CALCULATOR.url}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-4 hover:text-redcurrent"
        >
          {DUTIES_CALCULATOR.name}
        </a>
        . Estimates are a guide only; the amount you pay is set by customs.
      </P1>

      <H3 as="h2" id="returns" className="scroll-mt-[80px] font-bold">
        Returns: in-stock pieces
      </H3>
      <P1>{RETURNS_IN_STOCK}</P1>

      <H3 as="h2" className="font-bold">Returns: made-to-order &amp; bespoke pieces</H3>
      <P1>
        {RETURNS_MADE_TO_ORDER_PARTS[0]}
        <Link href="/ring-size-chart" className="underline underline-offset-4 hover:text-redcurrent">
          {RETURNS_MADE_TO_ORDER_PARTS[1]}
        </Link>
        {RETURNS_MADE_TO_ORDER_PARTS[2]}
      </P1>

      <H3 as="h2" className="font-bold">Exchanges</H3>
      <P1>{EXCHANGES}</P1>

      <H3 as="h2" className="font-bold">How to return</H3>
      <P1>
        {RETURNS_HOW_INTRO_PARTS[0]}
        <a href={`mailto:${RETURNS_EMAIL}`} className="underline underline-offset-4 hover:text-redcurrent">
          {RETURNS_HOW_INTRO_PARTS[1]}
        </a>
        {RETURNS_HOW_INTRO_PARTS[2]}
      </P1>
      <ul className="type-p1 list-disc space-y-[8px] pl-[20px] text-graphite">
        <li>
          <strong>In the UK:</strong> {RETURNS_UK}
        </li>
        <li>
          <strong>Outside the UK:</strong> {RETURNS_INTERNATIONAL}
        </li>
      </ul>

      <H3 as="h2" className="font-bold">Refunds &amp; fees</H3>
      <P1>{RETURNS_REFUNDS}</P1>

      <H3 as="h2" className="font-bold">Faulty items</H3>
      <P1>{RETURNS_FAULTY}</P1>
    </>
  );
}
