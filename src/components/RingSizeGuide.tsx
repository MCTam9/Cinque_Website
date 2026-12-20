import type { ElementType } from 'react';
import Link from 'next/link';
import { H3, P1 } from '@/components/typography';

const link = 'underline underline-offset-4 hover:text-redcurrent';

/**
 * How to measure, and tips: the same copy on /ring-size-chart and under the
 * chart on ring product pages. `headingAs` keeps the outline right: h2 on the
 * page, h3 inside a product page's chart.
 */
export default function RingSizeGuide({ headingAs = 'h2' }: { headingAs?: ElementType }) {
  return (
    <>
      <H3 as={headingAs} className="font-bold">How to measure</H3>
      <P1>
        <strong>From a ring you already wear:</strong> measure the inside of the ring straight
        across, at its widest point, in millimetres. Find the closest diameter in the chart.
      </P1>
      <P1>
        <strong>From your finger:</strong> wrap a thin strip of paper or string around the base of
        your finger, mark where it meets, then measure the length in millimetres. Find the closest
        circumference in the chart.
      </P1>

      <H3 as={headingAs} className="font-bold">Tips</H3>
      <P1>
        Measure at the end of the day, when your size is the most accurate, and make sure the ring
        will pass over your knuckle. If you are between two sizes, choose the larger.
        Wider bands fit more snugly, so you may want the next size up.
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
}
