import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Cinque',
    short_name: 'Cinque',
    description:
      'Cinque® — jewellery and object maker. Individually made, cast and hallmarked in London.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F1F0ED',
    theme_color: '#4D4B4A',
    // Without an icons array the manifest is ignored for install prompts.
    // The favicon's hand drawing on the site background, in the sizes phones ask for.
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
