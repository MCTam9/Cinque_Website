import { defineField, defineType } from 'sanity';

/**
 * Site Settings — a singleton, edited in place from Website → Site Settings.
 * Switches for whole sections of the site (see lib/sections.ts).
 */
export const siteSettings = defineType({
  name: 'siteSettings',
  title: 'Site Settings',
  type: 'document',
  fields: [
    defineField({
      name: 'hideLookbook',
      title: 'Hide Lookbook',
      type: 'boolean',
      initialValue: false,
      description:
        'Takes Lookbook out of the header and the Home page, removes "View in Lookbook" and Drop links to it, and sends /lookbook to the Home page. Your drops and images are kept; switch off to bring it back.',
    }),
    defineField({
      name: 'hidePress',
      title: 'Hide Press',
      type: 'boolean',
      initialValue: false,
      description:
        'Takes Press out of the header and the Home page, and sends /press and every press entry to the Home page. Your press entries are kept; switch off to bring it back.',
    }),
  ],
  preview: { prepare: () => ({ title: 'Site Settings' }) },
});
