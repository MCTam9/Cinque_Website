/**
 * Whether the Press section is public. Off: it leaves the header and the Home
 * page, drops out of the sitemap and llms.txt, and /press (and every entry
 * under it) redirects to Home. The pages, the Studio's Press documents and
 * their content stay as they are, so turning it back on is this one line.
 */
export const PRESS_VISIBLE = false;

/** /press or one of its entries. */
export const isPressPath = (pathname: string) =>
  pathname === '/press' || pathname.startsWith('/press/');
