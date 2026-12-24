/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Stops `next dev` writing an AGENTS.md into the repo.
  agentRules: false,
  experimental: { agentUpgrade: false },
  images: {
    // Sanity CDN is the only remote image source. next/image optimizes these.
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'cdn.sanity.io',
        pathname: '/images/**',
      },
    ],
  },
  // Catalog moved from /products to /shop (matches nav wording).
  async redirects() {
    return [
      { source: '/products', destination: '/shop', permanent: true },
      { source: '/products/:slug', destination: '/shop/:slug', permanent: true },
      // Category filtering moved from a query string to real routes. Redirect
      // rather than serving both: two URLs for identical content is the
      // duplication the move was meant to remove.
      // NOTE: deliberately no rule for `category=all` — unmatched query params
      // are forwarded to the destination, so `/shop?category=all` -> `/shop`
      // would redirect to `/shop?category=all` and loop. The canonical on
      // /shop collapses that variant instead.
      {
        source: '/shop',
        has: [
          {
            type: 'query',
            key: 'category',
            value: '(?<cat>rings|earrings|necklaces|objects)',
          },
        ],
        destination: '/shop/:cat',
        permanent: true,
      },
      // Contact lives in the Studio page's #contact section now.
      { source: '/contact', destination: '/studio', permanent: true },
      // Exhibition renamed to Press (and merged with the unused Press Item type).
      { source: '/exhibitions', destination: '/press', permanent: true },
      { source: '/exhibitions/:slug', destination: '/press/:slug', permanent: true },
      // Product renamed when a white gold option was added (2026-12-03).
      {
        source: '/shop/hand-and-hand-gimmel-ring-in-yellow-gold',
        destination: '/shop/hand-and-hand-gimmel-ring-in-gold',
        permanent: true,
      },
      // Canonical host is the bare apex — www is a separate Vercel domain
      // pointed at this same project, not a framework default.
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.cinque.studio' }],
        destination: 'https://cinque.studio/:path*',
        permanent: true,
      },
    ];
  },
  // NOTE: The Content-Security-Policy is intentionally NOT set here.
  // It is applied per-request (with a nonce, and path-scoped for /admin)
  // in src/proxy.ts. Non-nonce security headers live here as a baseline.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
