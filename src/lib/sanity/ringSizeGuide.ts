import { cache } from 'react';
import { groq } from 'next-sanity';
import { sanityFetch } from '@/lib/sanity/fetch';

export const RING_SIZE_GUIDE_ID = 'ringSizeGuide';

export interface RingSizeGuideDoc {
  guide?: unknown[] | null; // Portable Text: how to measure, tips, …
}

const ringSizeGuideQuery = groq`*[_id == "ringSizeGuide"][0]{ guide }`;

/** The Admin's sizing guide copy; null (built-in copy) if the document can't be read. */
export const getRingSizeGuide = cache(async (): Promise<RingSizeGuideDoc | null> =>
  sanityFetch<RingSizeGuideDoc | null>({
    label: 'ringSizeGuide',
    query: ringSizeGuideQuery,
    fallback: null,
  })
);
