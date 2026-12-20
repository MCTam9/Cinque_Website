import {
  PortableText as PortableTextBase,
  type PortableTextComponents,
} from '@portabletext/react';
import type { PortableTextBlock } from '@portabletext/types';
import { safeHref } from '@/lib/safeHref';

/**
 * Safe rich-text renderer for Sanity Portable Text.
 *
 * This deliberately renders structured content into React elements and never
 * injects raw HTML strings — satisfying the project's strict no-raw-HTML rule
 * while still supporting formatted CMS content.
 */

export const components: PortableTextComponents = {
  block: {
    // "Heading" in the Admin's rich text (e.g. the Bespoke process steps).
    h3: ({ children }) => <h3 className="type-h3">{children}</h3>,
  },
  marks: {
    // Renders standard link annotations. External links open in a new tab;
    // disallowed schemes (e.g. `javascript:`) collapse to `#`.
    link: ({ value, children }) => {
      const href = safeHref(value?.href as string | undefined) ?? '#';
      const external = /^https?:\/\//i.test(href);
      return (
        <a
          href={href}
          className="underline underline-offset-4 hover:text-redcurrent"
          {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        >
          {children}
        </a>
      );
    },
  },
};

/**
 * `headingAs` renders the Admin's "Heading" style as another element (e.g. h2
 * where the copy sits directly under the page's h1), keeping the outline right.
 */
export function PortableText({
  value,
  headingAs: Heading = 'h3',
}: {
  value?: PortableTextBlock[] | null;
  headingAs?: 'h2' | 'h3';
}) {
  if (!value) return null;
  const merged: PortableTextComponents =
    Heading === 'h3'
      ? components
      : {
          ...components,
          block: { h3: ({ children }) => <Heading className="type-h3">{children}</Heading> },
        };
  return <PortableTextBase value={value} components={merged} />;
}
