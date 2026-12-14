/**
 * URL scheme allowlist for CMS-authored links (Portable Text, Hero CTAs, Press
 * external links). Sanity Studio's `url` validation runs in the browser only —
 * the Content Lake accepts arbitrary strings over the mutation API, and React
 * 18 still renders `javascript:` hrefs into the DOM (which execute on click
 * under the storefront's `'unsafe-inline'` script-src).
 *
 * Allowed:
 *  - `http://` and `https://`
 *  - `mailto:`
 *  - `#...` same-page anchors
 *  - `/...` site-relative paths (excluding protocol-relative `//host`)
 */

const SAFE_EXTERNAL_RE = /^(?:https?:\/\/|mailto:)/i;

/** True for a site-relative path (`/shop`), never a protocol-relative URL (`//evil.tld`). */
export function isInternalPath(href: string): boolean {
  return href.startsWith('/') && !href.startsWith('//');
}

/** Returns a trimmed safe href, or `null` if the scheme is disallowed or empty. */
export function safeHref(raw?: string | null): string | null {
  const href = raw?.trim();
  if (!href) return null;
  if (isInternalPath(href) || href.startsWith('#') || SAFE_EXTERNAL_RE.test(href)) {
    return href;
  }
  return null;
}

/** Returns a trimmed `http(s)://` URL, or `null` for any other scheme. */
export function safeHttpUrl(raw?: string | null): string | null {
  const href = raw?.trim();
  if (!href) return null;
  return /^https?:\/\//i.test(href) ? href : null;
}
