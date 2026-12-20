import { PortableText } from '@/components/PortableText';
import { contactLine, heading, paragraph, type CopyBlock } from '@/lib/richTextBlocks';
import type { RingSizeGuideDoc } from '@/lib/sanity/ringSizeGuide';

/** Built-in copy, used only when the Admin's Ring Size Chart can't be read. */
const DEFAULT_GUIDE: CopyBlock[] = [
  heading('measure', 'How to measure'),
  paragraph(
    'm1',
    ['From a ring you already wear:', ['strong']],
    ' measure the inside of the ring straight across, at its widest point, in millimetres. Find the closest diameter in the chart.'
  ),
  paragraph(
    'm2',
    ['From your finger:', ['strong']],
    ' wrap a thin strip of paper or string around the base of your finger, mark where it meets, then measure the length in millimetres. Find the closest circumference in the chart.'
  ),
  heading('tips', 'Tips'),
  paragraph(
    't1',
    'Measure at the end of the day, when your size is the most accurate, and make sure the ring will pass over your knuckle. If you are between two sizes, choose the larger. Wider bands fit more snugly, so you may want the next size up.'
  ),
  contactLine(
    't2',
    'Made-to-order rings are made to the size you give us, so please check it carefully before ordering. Not sure? ',
    ' and we’ll help you measure.'
  ),
];

/**
 * The sizing guide (how to measure, tips, whatever the owner writes): above
 * the chart on /ring-size-chart and inside the chart on ring product pages.
 * One rich-text box in Admin → Website → Ring Size Chart; left empty, nothing
 * shows. The built-in copy stands in only when there is no `content` at all.
 * `headingAs` keeps the outline right: h2 on the page, h3 inside a product
 * page's chart. `compact` tightens the spacing for the product page.
 */
export default function RingSizeGuide({
  content,
  headingAs = 'h2',
  compact = false,
}: {
  content?: RingSizeGuideDoc | null;
  headingAs?: 'h2' | 'h3';
  compact?: boolean;
}) {
  const blocks = content ? (content.guide ?? []) : DEFAULT_GUIDE;
  if (!blocks.length) return null;
  return (
    <div
      className={`type-p1 flex flex-col text-graphite [&>:is(h2,h3)]:font-bold [&>:is(h2,h3):not(:first-child)]:mt-[10px] ${
        compact ? 'gap-[10px]' : 'gap-[20px]'
      }`}
    >
      <PortableText value={blocks as never} headingAs={headingAs} />
    </div>
  );
}
