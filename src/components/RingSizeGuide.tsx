import type { ElementType, ReactNode } from 'react';
import Link from 'next/link';
import { PortableText } from '@/components/PortableText';
import { H3, P1 } from '@/components/typography';
import type { RingSizeGuideDoc } from '@/lib/sanity/ringSizeGuide';

const link = 'underline underline-offset-4 hover:text-redcurrent';

/** Built-in copy, used only when the Admin's Ring Size Chart can't be read. */
const DEFAULT_HOW_TO_MEASURE = (
  <>
    <P1>
      <strong>From a ring you already wear:</strong> measure the inside of the ring straight
      across, at its widest point, in millimetres. Find the closest diameter in the chart.
    </P1>
    <P1>
      <strong>From your finger:</strong> wrap a thin strip of paper or string around the base of
      your finger, mark where it meets, then measure the length in millimetres. Find the closest
      circumference in the chart.
    </P1>
  </>
);

const DEFAULT_TIPS = (
  <>
    <P1>
      Measure at the end of the day, when your size is the most accurate, and make sure the ring
      will pass over your knuckle. If you are between two sizes, choose the larger. Wider bands
      fit more snugly, so you may want the next size up.
    </P1>
    <P1>
      Made-to-order rings are made to the size you give us, so please check it carefully before
      ordering. Not sure?{' '}
      <Link href="/studio#contact" className={link}>
        Contact us
      </Link>{' '}
      and we&rsquo;ll help you measure.
    </P1>
  </>
);

/**
 * How to measure, and tips: above the chart on /ring-size-chart and inside the
 * chart on ring product pages. Copy comes from Admin → Website → Ring Size
 * Chart (`content`); a section left empty there is left out, heading and all.
 * The built-in text above stands in only when there is no `content` at all.
 * `headingAs` keeps the outline right: h2 on the page, h3 inside a product
 * page's chart. `compact` tightens paragraph spacing for the product page.
 */
export default function RingSizeGuide({
  content,
  headingAs = 'h2',
  compact = false,
}: {
  content?: RingSizeGuideDoc | null;
  headingAs?: ElementType;
  compact?: boolean;
}) {
  const section = (
    title: string,
    blocks: unknown[] | null | undefined,
    fallback: ReactNode
  ) => {
    const text = content ? (blocks?.length ? <PortableText value={blocks as never} /> : null) : fallback;
    if (!text) return null;
    return (
      <>
        <H3 as={headingAs} className="font-bold">{title}</H3>
        <div className={`type-p1 flex flex-col text-graphite ${compact ? 'gap-[10px]' : 'gap-[20px]'}`}>
          {text}
        </div>
      </>
    );
  };
  return (
    <>
      {section('How to measure', content?.howToMeasure, DEFAULT_HOW_TO_MEASURE)}
      {section('Tips', content?.tips, DEFAULT_TIPS)}
    </>
  );
}
