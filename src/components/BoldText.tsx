/** Renders shared copy, with its **marked** phrases in bold. */
export default function BoldText({ text }: { text: string }) {
  return text.split('**').map((part, i) =>
    // Odd parts sit between a pair of marks.
    i % 2 ? (
      <strong key={i} className="font-bold">
        {part}
      </strong>
    ) : (
      part
    ),
  );
}
