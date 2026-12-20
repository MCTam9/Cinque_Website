import { cache } from 'react';
import { sanityFetch } from '@/lib/sanity/fetch';
import { ALL_VISIBLE, siteSettingsQuery, visibilityFrom, type SectionVisibility } from '@/lib/sections';

/**
 * Which hideable sections are shown, from the Admin's Site Settings. Read
 * once per render (React cache). A Sanity outage shows everything rather than
 * hiding a section nobody asked to hide.
 */
export const getSectionVisibility = cache(async (): Promise<SectionVisibility> => {
  const doc = await sanityFetch<{ hideLookbook?: boolean; hidePress?: boolean } | null>({
    label: 'siteSettings',
    query: siteSettingsQuery,
    fallback: null,
  });
  return doc ? visibilityFrom(doc) : ALL_VISIBLE;
});
