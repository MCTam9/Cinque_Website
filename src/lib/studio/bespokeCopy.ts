/**
 * The Studio page's Bespoke copy is one rich-text field (Admin → Studio Page →
 * Bespoke → "Bespoke copy"): intro paragraphs, the process heading, numbered
 * step headings and the closing line, in that order, as the owner writes them.
 *
 * Helpers here build the built-in copy as the same block shape, and read the
 * numbered steps back out of it for the HowTo structured data.
 */

type Span = { _type: 'span'; _key: string; text: string; marks: string[] };
export type CopyBlock = {
  _type: 'block';
  _key: string;
  style: 'normal' | 'h3';
  markDefs: { _type: 'link'; _key: string; href: string }[];
  children: Span[];
};

const span = (key: string, text: string, marks: string[] = []): Span => ({
  _type: 'span',
  _key: key,
  text,
  marks,
});

export const paragraph = (key: string, text: string): CopyBlock => ({
  _type: 'block',
  _key: key,
  style: 'normal',
  markDefs: [],
  children: [span(`${key}s`, text)],
});

export const heading = (key: string, text: string): CopyBlock => ({
  ...paragraph(key, text),
  style: 'h3',
});

/** "Contact us" linked to the contact form, then the rest of the sentence. */
export const contactLine = (key: string, rest: string): CopyBlock => ({
  _type: 'block',
  _key: key,
  style: 'normal',
  markDefs: [{ _type: 'link', _key: 'contactLink', href: '/studio#contact' }],
  children: [span(`${key}a`, 'Contact us', ['contactLink']), span(`${key}b`, rest)],
});

function textOf(block: unknown): string {
  const children = (block as { children?: { text?: string }[] })?.children ?? [];
  return children.map((c) => c.text ?? '').join('').trim();
}

/**
 * Numbered headings ("01 Conversation") and the paragraphs under each, as
 * HowTo steps. The heading just before the first numbered one names the
 * process. Empty when the copy has no numbered headings.
 */
export function bespokeSteps(blocks: unknown[] | null | undefined): {
  name?: string;
  steps: { title: string; text: string }[];
} {
  let name: string | undefined;
  const steps: { title: string; text: string }[] = [];
  let current: { title: string; text: string } | null = null;
  for (const b of blocks ?? []) {
    const style = (b as { style?: string })?.style;
    const text = textOf(b);
    if (!text) continue;
    if (style && /^h\d$/.test(style)) {
      const numbered = text.match(/^\d{1,2}\.?\s+(.+)$/);
      if (numbered) {
        current = { title: numbered[1], text: '' };
        steps.push(current);
      } else {
        if (!steps.length) name = text;
        current = null;
      }
    } else if (current) {
      current.text = current.text ? `${current.text} ${text}` : text;
    }
  }
  return { name, steps };
}
