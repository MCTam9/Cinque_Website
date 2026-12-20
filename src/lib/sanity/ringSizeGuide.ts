import { cache } from 'react';
import { groq } from 'next-sanity';
import { sanityFetch } from '@/lib/sanity/fetch';

export const RING_SIZE_GUIDE_ID = 'ringSizeGuide';

export interface RingSizeGuideDoc {
  howToMeasure?: unknown[] | null; // Portable Text
  tips?: unknown[] | null; // Portable Text
}

const ringSizeGuideQuery = groq`*[_id == "ringSizeGuide"][0]{ howToMeasure, tips }`;

/** The Admin's How to measure / Tips copy; null (built-in copy) if unset or unreachable. */
export const getRingSizeGuide = cache(async (): Promise<RingSizeGuideDoc | null> =>
  sanityFetch<RingSizeGuideDoc | null>({
    label: 'ringSizeGuide',
    query: ringSizeGuideQuery,
    fallback: null,
  })
);
