/**
 * Hideable site sections: Lookbook and Press, switched off and on in the Admin
 * (Website → Site Settings). A hidden section leaves the header, the Home page,
 * the sitemap and llms.txt, links to it elsewhere go, and its pages redirect
 * Home (middleware). The pages and their content stay as they are, so turning
 * a section back on brings everything back.
 *
 * Kept dependency-free (no Sanity client) so the middleware can use it too.
 */

export interface SectionVisibility {
  lookbook: boolean;
  press: boolean;
}

/** Shown unless the Admin says otherwise: a missing setting hides nothing. */
export const ALL_VISIBLE: SectionVisibility = { lookbook: true, press: true };

/** The single Site Settings document. */
export const SITE_SETTINGS_ID = 'siteSettings';

export const siteSettingsQuery = `*[_id == "${SITE_SETTINGS_ID}"][0]{ hideLookbook, hidePress }`;

export function visibilityFrom(
  doc: { hideLookbook?: boolean | null; hidePress?: boolean | null } | null | undefined
): SectionVisibility {
  return { lookbook: !doc?.hideLookbook, press: !doc?.hidePress };
}

const under = (pathname: string, base: string) =>
  pathname === base || pathname.startsWith(`${base}/`);

/** The hideable section a path belongs to, if any. */
export function sectionOf(pathname: string): keyof SectionVisibility | null {
  if (under(pathname, '/lookbook')) return 'lookbook';
  if (under(pathname, '/press')) return 'press';
  return null;
}
