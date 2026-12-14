import imageUrlBuilder from '@sanity/image-url';
import type { SanityImageSource } from '@sanity/image-url/lib/types/types';
import { publicEnv } from '@/lib/env';

// Built from public project/dataset identifiers (not `sanityClient`) so client
// components can build CDN URLs while `sanityClient` stays `server-only`.
const builder = imageUrlBuilder({
  projectId: publicEnv.NEXT_PUBLIC_SANITY_PROJECT_ID,
  dataset: publicEnv.NEXT_PUBLIC_SANITY_DATASET,
});

/** Build an optimized Sanity CDN image URL. e.g. urlFor(img).width(800).url() */
export function urlFor(source: SanityImageSource) {
  return builder.image(source);
}
