import { defineField, defineType } from 'sanity';
import { richTextBlock } from '../objects/richText';

/**
 * Ring Size Chart — a singleton, edited in place from Website → Ring Size
 * Chart. The sizing guide (how to measure, tips) shown above the chart on
 * /ring-size-chart and inside the chart on every ring's product page, as one
 * rich-text box. The chart itself is generated from the size table in code.
 */
const richText = richTextBlock();

export const ringSizeGuide = defineType({
  name: 'ringSizeGuide',
  title: 'Ring Size Chart',
  type: 'document',
  fields: [
    defineField({
      name: 'guide',
      title: 'Sizing guide',
      type: 'array',
      of: [richTextBlock({ headings: true })],
      description:
        'All the text above the chart in one box, e.g. "How to measure" and "Tips". Set a line to "Heading" for a bold sub-heading. Leave empty to show the chart on its own.',
    }),
    // Superseded by guide, which holds both as one rich text. Kept hidden so
    // existing data isn't flagged as unknown; nothing reads them.
    defineField({ name: 'howToMeasure', type: 'array', of: [richText], hidden: true }),
    defineField({ name: 'tips', type: 'array', of: [richText], hidden: true }),
  ],
  preview: { prepare: () => ({ title: 'Ring Size Chart' }) },
});
