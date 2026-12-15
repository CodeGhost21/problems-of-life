import type { CSSProperties, ReactNode } from "react";
import { highlightPython } from "../lib/highlight-python";

interface CodeBlockProps {
  source: string;
  /** Colour it as a totum program. Without it the text is shown as it is. */
  python?: boolean;
  /** A gutter with each line's number, for long files people refer to by line. */
  lineNumbers?: boolean;
  className?: string;
}

/** The stretches of a text, split into lines, each a list of parts, coloured when it is Python. */
function lines(source: string, python: boolean): ReactNode[][] {
  const out: ReactNode[][] = [[]];
  const stretches: [string, string | undefined][] = python ? highlightPython(source) : [[source, undefined]];
  stretches.forEach(([text, tok], i) =>
    text.split("\n").forEach((part, at) => {
      if (at > 0) out.push([]);
      if (part) out.at(-1)!.push(tok ? <span key={`${i}.${at}`} className={tok}>{part}</span> : part);
    }),
  );
  return out;
}

/**
 * Code in the monospace font: a totum program coloured as the totum site colours it, or plain text.
 * Long lines wrap, and a wrapped part sits under its own line's indent rather than at the left
 * edge. A Server Component: the colouring happens at build time and no highlighter reaches the browser.
 */
export function CodeBlock({ source, python = false, lineNumbers = false, className = "" }: CodeBlockProps) {
  const text = source.trimEnd();
  const rows = text.split("\n");
  // With line numbers, a wrapped part also clears the gutter (its width, plus the 2ch gap).
  const gutter = String(rows.length).length;
  const indents = rows.map((line) => /^ */.exec(line)![0].length + (lineNumbers ? gutter + 2 : 0));
  return (
    // Focusable, so a tall program can be scrolled from the keyboard.
    <pre
      tabIndex={0}
      className={`overflow-y-auto rounded-lg border border-line bg-band px-5 py-4 font-mono text-sm leading-relaxed whitespace-pre-wrap sm:px-6 sm:py-5 ${className}`}
    >
      <code>
        {lines(text, python).map((parts, i) => (
          <span
            key={i}
            className="block [overflow-wrap:anywhere] ps-(--indent) -indent-(--indent)"
            style={{ "--indent": `${indents[i]}ch` } as CSSProperties}
          >
            {lineNumbers && (
              <span aria-hidden data-line={i + 1} className="me-[2ch] inline-block w-(--gutter) text-end text-muted-foreground select-none" style={{ "--gutter": `${gutter}ch` } as CSSProperties}>
                {i + 1}
              </span>
            )}
            {parts.length ? parts : "\n"}
          </span>
        ))}
      </code>
    </pre>
  );
}
