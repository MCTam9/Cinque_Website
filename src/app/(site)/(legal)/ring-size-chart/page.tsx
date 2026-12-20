import type { Metadata } from 'next';
import Link from 'next/link';
import RingSizeChart from '@/components/RingSizeChart';
import { H1, H3, P1 } from '@/components/typography';

export const metadata: Metadata = {
  title: 'Ring Size Chart',
  description:
    'Cinque® ring sizes in UK letters, with US, EU and Japanese equivalents, inner circumference and diameter, and how to measure your size at home.',
  alternates: { canonical: '/ring-size-chart' },
};

const link = 'underline underline-offset-4 hover:text-redcurrent';

/** Footer page: the full chart (always open) plus how to measure. */
export default function RingSizeChartPage() {
  return (
    <>
      <H1>Ring Size Chart</H1>

      <P1>
        Our rings are made in UK letter sizes. Find your size below, with its US, EU and Japanese
        equivalents and inner measurements.
      </P1>

      <RingSizeChart showAll alwaysOpen />

      <H3 as="h2" className="font-bold">How to measure</H3>
      <P1>
        <strong>From a ring you already wear:</strong> measure the inside of the ring straight
        across, at its widest point, in millimetres. Find the closest diameter in the chart.
      </P1>
      <P1>
        <strong>From your finger:</strong> wrap a thin strip of paper or string around the base of
        your finger, mark where it meets, then measure the length in millimetres. Find the closest
        circumference in the chart.
      </P1>

      <H3 as="h2" className="font-bold">Tips</H3>
      <P1>
        Measure at the end of the day, when your fingers are warm and at their largest, and make
        sure the ring will pass over your knuckle. If you are between two sizes, choose the larger.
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
