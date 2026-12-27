import { NextRequest, NextResponse } from 'next/server';
import { ALL_VISIBLE, sectionOf, siteSettingsQuery, visibilityFrom, type SectionVisibility } from '@/lib/sections';

/**
 * Content-Security-Policy, applied per-request.
 *
 * LOCATION MATTERS: this file must live at `src/proxy.ts`, not the repo
 * root. Next only loads the proxy (middleware, before Next 16) from the project
 * root *or* `src/`, and this project keeps its app in `src/app`. It sat at the root until 2026-09-07,
 * which meant it never ran and the site shipped no CSP at all. If you move it,
 * verify with `curl -D- <url> | grep -i content-security` — an inert proxy
 * fails silently.
 *
 * ── Three policies ────────────────────────────────────────────────────────
 *
 * 1. Storefront (default): script-src allows 'unsafe-inline'. This is a
 *    deliberate trade, not an oversight. Next's App Router ships its hydration
 *    payload as ~14 inline `self.__next_f.push(...)` scripts per page. Next
 *    nonces those by reading the CSP *request* header at render time, but
 *    nothing in the ISR cache key accounts for the nonce — so a prerendered
 *    page has no nonce baked in, and serving it under a nonce-only policy
 *    blocks every one of those scripts: no hydration, dead nav, dead cart,
 *    dead gallery. Requiring a nonce here would mean forcing every storefront
 *    route to render per request, which is exactly what the SEO work removed.
 *
 *    What this policy still buys: `object-src 'none'`, `base-uri 'self'`,
 *    `form-action 'self'`, `frame-ancestors 'none'`, no `unsafe-eval`, and a
 *    tight `connect-src` that limits where a successful injection could
 *    exfiltrate to. The residual risk is low here because the storefront
 *    renders no user-supplied content: everything comes from Sanity via
 *    authenticated editors, through `@portabletext/react`, which builds React
 *    elements and never injects raw HTML.
 *
 * 2. Checkout (/cart, /checkout): nonce-based, no 'unsafe-inline'. These are
 *    the pages that touch money and personal data, so they get the strict
 *    policy and pay for it with dynamic rendering (see the `force-dynamic` in
 *    their layouts). That costs nothing in search terms — both are noindexed.
 *
 * 3. /admin (Sanity Studio): a client app that needs 'unsafe-inline',
 *    'unsafe-eval' and blob: workers. A strict policy white-screens it, so it
 *    gets its own scoped policy.
 */

/** Stripe.js, Embedded Checkout and Stripe's fraud-signal frame. */
const STRIPE_SCRIPT = 'https://js.stripe.com';
const STRIPE_FRAME = 'https://js.stripe.com https://*.stripe.com https://hooks.stripe.com https://m.stripe.network';
const STRIPE_CONNECT = 'https://api.stripe.com https://m.stripe.network';

// `upgrade-insecure-requests` would rewrite http://localhost subresources to
// https in local dev, so it is production-only.
const isProd = process.env.NODE_ENV === 'production';

// `next dev` evaluates its bundles with eval(); without this every page
// renders but never hydrates locally. Production builds don't need it.
const DEV_EVAL = isProd ? '' : " 'unsafe-eval'";

function baseDirectives(): string[] {
  return [
    `default-src 'self'`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob: https://cdn.sanity.io https://*.stripe.com`,
    `font-src 'self' data:`,
    `connect-src 'self' ${STRIPE_CONNECT} https://*.sanity.io wss://*.sanity.io`,
    `frame-src ${STRIPE_FRAME}`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
    ...(isProd ? ['upgrade-insecure-requests'] : []),
  ];
}

/** Cacheable storefront policy — see note 1 above on 'unsafe-inline'. */
function buildStorefrontCsp(): string {
  return [`script-src 'self' 'unsafe-inline'${DEV_EVAL} ${STRIPE_SCRIPT}`, ...baseDirectives()].join('; ');
}

/** Strict, nonce-based policy for the checkout flow. */
function buildCheckoutCsp(nonce: string): string {
  return [
    `script-src 'self' 'nonce-${nonce}'${DEV_EVAL} ${STRIPE_SCRIPT}`,
    ...baseDirectives(),
  ].join('; ');
}

function buildStudioCsp(): string {
  // Sanity Studio requirements. Kept permissive but still scoped to Studio.
  return [
    `default-src 'self'`,
    `script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https://core.sanity-cdn.com`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob: https://cdn.sanity.io https://*.sanity.io`,
    // The Studio loads its interface font from Sanity.
    `font-src 'self' data: https://design-system-static.sanity.io`,
    // sanity-cdn.com is where the Studio fetches its auto-update manifest;
    // without it the Studio logs a CSP error on every load.
    `connect-src 'self' https://*.sanity.io wss://*.sanity.io https://*.api.sanity.io https://*.sanity-cdn.com`,
    `worker-src 'self' blob:`,
    `frame-ancestors 'none'`,
    `base-uri 'self'`,
  ].join('; ');
}

/**
 * ── Admin on its own origin ──────────────────────────────────────────────
 *
 * In production the Studio lives at https://admin.cinque.studio/admin, not
 * https://cinque.studio/admin. The Studio signs in with a token kept in
 * localStorage (sanity.config.ts: `loginMethod: 'token'`), and localStorage
 * is per origin: script on the storefront — which has to allow
 * 'unsafe-inline' (note 1) — can't read a token that lives on another origin.
 *
 * That only holds while the admin host serves *nothing but* the Studio. If a
 * storefront page rendered on admin.cinque.studio, any injection in it would
 * run beside the token and the split would be pointless. So the admin host is
 * an allowlist (ADMIN_HOST_PATHS) and everything else there is a 404.
 *
 * Other hosts (localhost, *.vercel.app previews) keep the old single-origin
 * behaviour so /admin works in development and on preview deployments.
 */
const ADMIN_HOST = 'admin.cinque.studio';
const PUBLIC_HOSTS = new Set(['cinque.studio', 'www.cinque.studio']);

/** Paths the admin host serves. `/_next/static` never reaches the proxy. */
function isAdminHostPath(pathname: string): boolean {
  return (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname.startsWith('/api/admin/') ||
    // Harmless non-HTML assets the browser asks for on any page.
    pathname === '/favicon.ico' ||
    pathname === '/icon.png' ||
    pathname === '/apple-icon.png' ||
    pathname === '/cursor.png' // globals.css, loaded by the root layout
  );
}

function hostOf(request: NextRequest): string {
  return (request.headers.get('host') ?? '').toLowerCase().replace(/:\d+$/, '');
}

function notFound(): NextResponse {
  return new NextResponse('Not found', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex' },
  });
}

/** Routing for the two production hosts; null means carry on as normal. */
function routeByHost(request: NextRequest): NextResponse | null {
  const host = hostOf(request);
  const { pathname, search } = request.nextUrl;

  if (host === ADMIN_HOST) {
    if (pathname === '/') {
      return NextResponse.redirect(new URL('/admin', `https://${ADMIN_HOST}`), 308);
    }
    if (pathname === '/robots.txt') {
      return new NextResponse('User-agent: *\nDisallow: /\n', {
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
    if (!isAdminHostPath(pathname)) return notFound();
    return null;
  }

  if (PUBLIC_HOSTS.has(host)) {
    if (pathname === '/admin' || pathname.startsWith('/admin/')) {
      // Old bookmarks and links keep working.
      return NextResponse.redirect(`https://${ADMIN_HOST}${pathname}${search}`, 308);
    }
    if (pathname.startsWith('/api/admin/')) return notFound();
  }

  return null;
}

/**
 * Site Settings' section switches, for the redirect. Read from Sanity's
 * public CDN only on Lookbook and Press requests, and kept for a minute per
 * instance, so a switch takes effect within about a minute. Any failure shows
 * the section: an outage should never hide one.
 */
const SETTINGS_TTL_MS = 60_000;
let settingsCache: { at: number; value: SectionVisibility } | null = null;

async function sectionVisibility(): Promise<SectionVisibility> {
  if (settingsCache && Date.now() - settingsCache.at < SETTINGS_TTL_MS) return settingsCache.value;
  let value = ALL_VISIBLE;
  try {
    const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
    const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET;
    const url = `https://${projectId}.apicdn.sanity.io/v2024-01-01/data/query/${dataset}?query=${encodeURIComponent(siteSettingsQuery)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
    if (res.ok) value = visibilityFrom((await res.json()).result);
  } catch {
    // Keep ALL_VISIBLE.
  }
  settingsCache = { at: Date.now(), value };
  return value;
}

/** The checkout flow, which gets the strict policy. */
function isCheckoutPath(pathname: string): boolean {
  return ['/cart', '/checkout'].some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const routed = routeByHost(request);
  if (routed) return routed;

  // A section hidden in Site Settings (lib/sections.ts): its pages go Home.
  // Temporary (307), as it may come back.
  const section = sectionOf(pathname);
  if (section && !(await sectionVisibility())[section]) {
    return NextResponse.redirect(new URL('/', request.url), 307);
  }

  // Sanity Studio (CMS editor) is mounted at /admin and needs the relaxed CSP.
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    const response = NextResponse.next();
    response.headers.set('Content-Security-Policy', buildStudioCsp());
    if (hostOf(request) === ADMIN_HOST) response.headers.set('X-Robots-Tag', 'noindex');
    return response;
  }

  if (isCheckoutPath(pathname)) {
    // Fresh nonce per request.
    const nonce = btoa(crypto.randomUUID());
    const csp = buildCheckoutCsp(nonce);

    // Next reads the nonce out of the CSP on the *request* headers to nonce its
    // own inline bootstrap scripts, so it has to be set on both.
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-nonce', nonce);
    requestHeaders.set('Content-Security-Policy', csp);

    const response = NextResponse.next({ request: { headers: requestHeaders } });
    response.headers.set('Content-Security-Policy', csp);
    return response;
  }

  const response = NextResponse.next();
  response.headers.set('Content-Security-Policy', buildStorefrontCsp());
  return response;
}

export const config = {
  // Everything except static assets and the image optimizer. Note there is no
  // prefetch exclusion: skipping prefetches would leave some responses without
  // a policy, and the header is cheap to set.
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
