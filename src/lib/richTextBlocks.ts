/**
 * Builders for Portable Text blocks, the shape the Admin's rich-text boxes
 * hold: used for built-in copy that stands in when the Admin can't be read,
 * so it renders through exactly the same path as the owner's own text.
 */

type Span = { _type: 'span'; _key: string; text: string; marks: string[] };
export type CopyBlock = {
  _type: 'block';
  _key: string;
  style: 'normal' | 'h3';
  markDefs: { _type: 'link'; _key: string; href: string }[];
  children: Span[];
};

/** A paragraph from parts: plain strings, or [text, marks] such as ['Hi', ['strong']]. */
export function paragraph(key: string, ...parts: (string | [string, string[]])[]): CopyBlock {
  return {
    _type: 'block',
    _key: key,
    style: 'normal',
    markDefs: [],
    children: parts.map((p, i) => {
      const [text, marks] = typeof p === 'string' ? [p, []] : p;
      return { _type: 'span', _key: `${key}s${i}`, text, marks };
    }),
  };
}

export const heading = (key: string, text: string): CopyBlock => ({
  ...paragraph(key, text),
  style: 'h3',
});

/** A paragraph that is one link, e.g. an email address with a mailto: link. */
export function linkLine(key: string, text: string, href: string): CopyBlock {
  const block = paragraph(key, [text, ['link']]);
  block.markDefs = [{ _type: 'link', _key: 'link', href }];
  return block;
}

/** "Contact us" linked to the contact form, then the rest of the sentence. */
export function contactLine(key: string, before: string, after: string): CopyBlock {
  const block = paragraph(key, before, ['Contact us', ['contactLink']], after);
  block.markDefs = [{ _type: 'link', _key: 'contactLink', href: '/studio#contact' }];
  block.children = block.children.filter((c) => c.text);
  return block;
}
