import { defineField, defineType } from 'sanity';

/**
 * Internal production notes for one product: casting house, SLA, resin print
 * settings, lead times, QC. The storefront never reads them.
 *
 * Kept in their own document, not on the product, because the dataset is
 * public (Sanity Free plan: no private datasets, no document-level grants), so
 * any field on a published product is readable by anyone over the query API.
 * These live under a dotted id, `productNotes.<productId>`, and Sanity serves
 * any id containing a `.` only to a request with a token — the same thing
 * that keeps orders and bespoke entries private (see order.ts).
 *
 * The dotted id is the whole protection: they must only be opened through the
 * Catalog → Production notes list (structure.ts), which builds that id. The
 * global create menu and Duplicate are switched off for this type
 * (sanity.config.ts), and the validation below flags a plain id.
 *
 * Live-edit: changes save as you type, with no draft/publish step.
 */
export const PRODUCT_NOTES_ID_PREFIX = 'productNotes.';
export const PRODUCT_NOTES_TEMPLATE = 'productNotes-by-product';

export const productNotes = defineType({
  name: 'productNotes',
  title: 'Production notes',
  type: 'document',
  liveEdit: true,
  validation: (rule) =>
    rule.custom((doc) =>
      doc && !String(doc._id).replace(/^drafts\./, '').startsWith(PRODUCT_NOTES_ID_PREFIX)
        ? 'This note has a public id. Delete it and open the product from Catalog → Production notes instead.'
        : true
    ),
  fields: [
    defineField({
      name: 'product',
      title: 'Product',
      type: 'reference',
      to: [{ type: 'product' }],
      // Weak, so a product can still be deleted while it has notes.
      weak: true,
      readOnly: true,
    }),
    defineField({
      name: 'dropNumber',
      title: 'Drop Number',
      type: 'string',
      description: 'Internal drop / batch identifier (e.g. "D-014").',
    }),
    defineField({
      name: 'internalSLADays',
      title: 'Internal SLA (days)',
      type: 'number',
      description: 'Target days from order to dispatch for made-to-order pieces.',
      validation: (rule) => rule.min(0).integer(),
    }),
    defineField({
      name: 'clearResinPrintNotes',
      title: 'Clear Resin Printing Notes',
      type: 'text',
      rows: 3,
      description:
        'SLA/DLP clear resin print settings, support removal and post-cure notes for the master pattern.',
    }),
    defineField({
      name: 'castingHouse',
      title: 'Casting House',
      type: 'string',
    }),
    defineField({
      name: 'leadTimeNotes',
      title: 'Lead Time Notes',
      type: 'text',
      rows: 2,
    }),
    defineField({
      name: 'qcChecklist',
      title: 'QC Checklist',
      type: 'array',
      of: [{ type: 'string' }],
      options: { layout: 'tags' },
    }),
  ],
  preview: {
    select: { title: 'product.title', media: 'product.images.0' },
    prepare: ({ title, media }) => ({ title: title ?? 'Production notes', subtitle: 'Production notes', media }),
  },
});
