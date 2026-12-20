import type { Metadata } from 'next';
import RingSizeChart from '@/components/RingSizeChart';
import RingSizeGuide from '@/components/RingSizeGuide';
import { H1, P1 } from '@/components/typography';
import { getRingSizeGuide } from '@/lib/sanity/ringSizeGuide';

export const metadata: Metadata = {
  title: 'Ring Size Chart',
  description:
    'Cinque® ring sizes in UK letters, with US, EU and Japanese equivalents, inner circumference and diameter, and how to measure your size at home.',
  alternates: { canonical: '/ring-size-chart' },
};

/** Footer page: the full chart (always open) plus how to measure. */
export const revalidate = 60;

export default async function RingSizeChartPage() {
  const guide = await getRingSizeGuide();
  return (
    <>
      <H1>Ring Size Chart</H1>

      <P1>
        Our rings are made in UK letter sizes. Find your size in the chart below, with its US, EU and Japanese
        equivalents and inner measurements.
      </P1>

      <RingSizeGuide content={guide} />

      <RingSizeChart showAll alwaysOpen />
    </>
  );
}
