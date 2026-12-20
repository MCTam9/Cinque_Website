import { defineArrayMember, defineField, defineType } from 'sanity';
import { crop2x3, crop5x7, crop21x9 } from '../imageCrop';
import { richTextBlock } from '../objects/richText';

/**
 * The Studio page (/studio) — a singleton, like Home: only one exists, edited
 * in place, never created or deleted.
 *
 * Every field is optional. Left blank, most fall back to the built-in copy
 * and Figma imagery it shipped with, so /studio always renders in full — the
 * same degrade-gracefully rule the rest of the storefront follows. The contact
 * sidebar (intro, email, response time, address) is the exception: left empty,
 * a line is hidden.
 */
export const studioPage = defineType({
  name: 'studioPage',
  title: 'Studio Page',
  type: 'document',
  groups: [
    { name: 'about', title: 'About', default: true },
    { name: 'contact', title: 'Contact' },
    { name: 'bespoke', title: 'Bespoke' },
    { name: 'seo', title: 'SEO' },
  ],
  fields: [
    // ── About ──
    defineField({
      name: 'label',
      title: 'Opening line',
      type: 'string',
      group: 'about',
      description: 'The grey line above the About copy, e.g. "[Cinque: five]".',
    }),
    defineField({
      name: 'about',
      title: 'About copy',
      type: 'array',
      group: 'about',
      of: [defineArrayMember({ type: 'block' })],
      description:
        'The studio story. Each paragraph is spaced automatically; links open in a new tab.',
    }),
    defineField({
      name: 'instagramUrl',
      title: 'Instagram link',
      type: 'url',
      group: 'about',
      description:
        'Where "Follow us on Instagram" points. Leave blank to use the studio account.',
    }),
    defineField({
      name: 'portrait',
      title: 'Portrait image',
      type: 'image',
      group: 'about',
      options: { hotspot: crop5x7 },
      description: 'Beside the About copy, cropped to a 5:7 portrait.',
      fields: [
        defineField({
          name: 'alt',
          title: 'Alt text',
          type: 'string',
          description: 'Describes the image for accessibility and SEO.',
        }),
      ],
    }),
    // ── Contact ──
    defineField({
      name: 'bandImage',
      title: 'Wide band image',
      type: 'image',
      group: 'contact',
      options: { hotspot: crop21x9 },
      description: 'The full-width 21:9 band between Contact and Bespoke.',
      fields: [
        defineField({
          name: 'alt',
          title: 'Alt text',
          type: 'string',
          description: 'Describes the image for accessibility and SEO.',
        }),
      ],
    }),
    defineField({
      name: 'contactDetails',
      title: 'Contact details',
      type: 'array',
      group: 'contact',
      of: [richTextBlock({ headings: true })],
      description:
        'Everything beside the contact form in one box: intro, email, response time, address. To link an email address, select it, add a Link and enter "mailto:" followed by the address. Shift+Enter starts a new line within a paragraph. Leave empty to hide it.',
    }),
    // Superseded by contactDetails, which holds the next four as one rich text.
    // Kept hidden so existing data isn't flagged as unknown; nothing reads them.
    defineField({
      name: 'contactIntro',
      title: 'Contact intro',
      type: 'text',
      rows: 2,
      group: 'contact',
      hidden: true,
      description: 'The line above the email address, beside the contact form. Leave empty to hide it.',
    }),
    defineField({
      name: 'email',
      title: 'Contact email',
      type: 'string',
      group: 'contact',
      hidden: true,
      description: 'Shown as a mailto link. This does not change where the form sends. Leave empty to hide it.',
    }),
    defineField({
      name: 'commissionNote',
      title: 'Contact form note',
      type: 'text',
      rows: 2,
      group: 'contact',
      description: 'Shown in the contact form above the extra fields below, e.g. "For bespoke commissions, kindly include:". Each line break shows as a new line.',
    }),
    defineField({
      name: 'contactFields',
      title: 'Contact form fields',
      type: 'array',
      group: 'contact',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'contactField',
          fields: [
            defineField({
              name: 'label',
              title: 'Field',
              type: 'string',
              description: 'The label above the box, e.g. "Desired timeline".',
              validation: (r) => r.required(),
            }),
            defineField({
              name: 'example',
              title: 'Example',
              type: 'string',
              description:
                'Optional. Shown in grey inside the empty box, and gone once the visitor types, e.g. "e.g. Spring 2027".',
            }),
          ],
          preview: { select: { title: 'label', subtitle: 'example' } },
        }),
      ],
      description:
        'Each item becomes an optional field in the contact form. Answers arrive in the enquiry email under the same label. A field mentioning "ring size" also gets the size chart link. Name, email, phone, country and message are always included.',
    }),
    // Superseded by contactFields (plain lines, no examples). Kept hidden so
    // existing data isn't flagged as unknown; the page only falls back to it
    // when contactFields is empty.
    defineField({
      name: 'commissionChecklist',
      title: 'Old contact form fields',
      type: 'array',
      group: 'contact',
      hidden: true,
      of: [defineArrayMember({ type: 'string' })],
    }),
    defineField({
      name: 'responseTime',
      title: 'Response time',
      type: 'string',
      group: 'contact',
      hidden: true,
      description: 'e.g. "We aim to respond within 2–3 working days." Leave empty to hide it.',
    }),
    defineField({
      name: 'thankYouMessage',
      title: 'Thank-you message',
      type: 'text',
      rows: 2,
      group: 'contact',
      description:
        'Shown under the contact form once a message is sent. Left empty, it says just "Thank you — your message has been sent." so visitors always know it went through.',
    }),
    defineField({
      name: 'address',
      title: 'Address',
      type: 'text',
      rows: 3,
      group: 'contact',
      hidden: true,
      description: 'Each line break shows as a new line. Leave empty to hide it.',
    }),

    // ── Bespoke (below Contact) ──
    defineField({
      name: 'bespokeImages',
      title: 'Bespoke image row',
      type: 'array',
      group: 'bespoke',
      description:
        'A row of 4 images directly below the Bespoke heading, cropped to 2:3. Only the first 4 show.',
      of: [
        defineArrayMember({
          type: 'image',
          options: { hotspot: crop2x3 },
          fields: [
            defineField({
              name: 'alt',
              title: 'Alt text',
              type: 'string',
              description: 'Describes the image for accessibility and SEO.',
            }),
          ],
        }),
      ],
    }),
    defineField({
      name: 'bespokeImage',
      title: 'Bespoke image',
      type: 'image',
      group: 'bespoke',
      options: { hotspot: crop5x7 },
      description: 'Beside the Bespoke copy, cropped to a 5:7 portrait — same treatment as the About portrait.',
      fields: [
        defineField({
          name: 'alt',
          title: 'Alt text',
          type: 'string',
          description: 'Describes the image for accessibility and SEO.',
        }),
      ],
    }),
    defineField({
      name: 'bespokeCopy',
      title: 'Bespoke copy',
      type: 'array',
      group: 'bespoke',
      of: [richTextBlock({ headings: true })],
      description:
        'All the Bespoke text in one box: intro, process, closing line. Set a line to "Heading" for a bold sub-heading, e.g. "Bespoke Commission Process" or "01 Conversation"; numbered headings are also read by search engines as the commission steps. Leave empty to hide the text.',
    }),
    // Superseded by bespokeCopy, which holds all four as one rich text. Kept
    // hidden so existing data isn't flagged as unknown; nothing reads them.
    defineField({
      name: 'bespokeIntro',
      title: 'Bespoke intro',
      type: 'array',
      group: 'bespoke',
      hidden: true,
      of: [defineArrayMember({ type: 'block' })],
      description: 'The opening paragraphs, above the commission process steps.',
    }),
    defineField({
      name: 'bespokeProcessLabel',
      title: 'Process heading',
      type: 'string',
      group: 'bespoke',
      hidden: true,
      description: 'e.g. "Bespoke Commission Process".',
    }),
    defineField({
      name: 'bespokeSteps',
      title: 'Commission process steps',
      type: 'array',
      group: 'bespoke',
      hidden: true,
      of: [
        defineArrayMember({
          type: 'object',
          name: 'bespokeStep',
          fields: [
            defineField({
              name: 'number',
              title: 'Number',
              type: 'string',
              description: 'e.g. "01".',
              validation: (rule) => rule.required(),
            }),
            defineField({
              name: 'title',
              title: 'Title',
              type: 'string',
              description: 'e.g. "Conversation".',
              validation: (rule) => rule.required(),
            }),
            defineField({
              name: 'body',
              title: 'Body',
              type: 'array',
              of: [defineArrayMember({ type: 'block' })],
            }),
          ],
          preview: {
            select: { number: 'number', title: 'title' },
            prepare: ({ number, title }) => ({
              title: number ? `${number} ${title}` : title,
            }),
          },
        }),
      ],
    }),
    defineField({
      name: 'bespokeClosing',
      title: 'Closing line',
      type: 'array',
      group: 'bespoke',
      hidden: true,
      of: [defineArrayMember({ type: 'block' })],
      description:
        'The final call to action below the process steps, e.g. "Contact us to begin a bespoke commission…".',
    }),

    // ── SEO ──
    defineField({
      name: 'seoDescription',
      title: 'Search description',
      type: 'text',
      rows: 3,
      group: 'seo',
      description: 'The summary search engines show for /studio. Around 155 characters.',
    }),
  ],
  preview: {
    prepare: () => ({ title: 'Studio Page' }),
  },
});
