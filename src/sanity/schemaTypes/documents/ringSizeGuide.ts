import { defineField, defineType } from 'sanity';
import { richTextBlock } from '../objects/richText';

/**
 * Ring Size Chart — a singleton, edited in place from Website → Ring Size
 * Chart. The "How to measure" and "Tips" copy shown above the chart on
 * /ring-size-chart and inside the chart on every ring's product page. The
 * chart itself is generated from the size table in code. A section left empty
 * is hidden.
 */
const richText = richTextBlock();

export const ringSizeGuide = defineType({
  name: 'ringSizeGuide',
  title: 'Ring Size Chart',
  type: 'document',
  fields: [
    defineField({
      name: 'howToMeasure',
      title: 'How to measure',
      type: 'array',
      of: [richText],
      description:
        'Shown under the "How to measure" heading. Each paragraph is spaced automatically. Leave empty to hide this section, heading included.',
    }),
    defineField({
      name: 'tips',
      title: 'Tips',
      type: 'array',
      of: [richText],
      description:
        'Shown under the "Tips" heading. Each paragraph is spaced automatically. Leave empty to hide this section, heading included.',
    }),
  ],
  preview: { prepare: () => ({ title: 'Ring Size Chart' }) },
});
