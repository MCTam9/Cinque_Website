import { defineArrayMember, defineField, defineType } from 'sanity';

/**
 * Ring Size Chart — a singleton, edited in place from Website → Ring Size
 * Chart. The "How to measure" and "Tips" copy shown above the chart on
 * /ring-size-chart and inside the chart on every ring's product page. The
 * chart itself is generated from the size table in code. A section left empty
 * is hidden.
 */
const richText = defineArrayMember({
  type: 'block',
  styles: [{ title: 'Normal', value: 'normal' }],
  lists: [],
  marks: {
    decorators: [
      { title: 'Bold', value: 'strong' },
      { title: 'Italic', value: 'em' },
    ],
    annotations: [
      {
        name: 'link',
        type: 'object',
        title: 'Link',
        fields: [
          {
            name: 'href',
            type: 'url',
            title: 'Link to',
            description: 'A page on this site, e.g. /studio#contact, or a full web address.',
            validation: (r) =>
              r.uri({ allowRelative: true, scheme: ['http', 'https', 'mailto'] }),
          },
        ],
      },
    ],
  },
});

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
