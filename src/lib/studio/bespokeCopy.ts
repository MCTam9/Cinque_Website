/**
 * The Studio page's Bespoke copy is one rich-text field (Admin → Studio Page →
 * Bespoke → "Bespoke copy"): intro paragraphs, the process heading, numbered
 * step headings and the closing line, in that order, as the owner writes them.
 *
 * This reads the numbered steps back out of it for the HowTo structured data.
 */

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
