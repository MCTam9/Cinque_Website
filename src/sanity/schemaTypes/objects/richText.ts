import { defineArrayMember } from 'sanity';

/**
 * A rich-text block for owner-written copy: paragraphs, bold, italic and links
 * (to a page on this site such as /studio#contact, or a full web address).
 * `headings` adds a "Heading" style, rendered as a bold sub-heading.
 */
export function richTextBlock({ headings = false }: { headings?: boolean } = {}) {
  return defineArrayMember({
    type: 'block',
    styles: [
      { title: 'Normal', value: 'normal' },
      ...(headings ? [{ title: 'Heading', value: 'h3' }] : []),
    ],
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
}
