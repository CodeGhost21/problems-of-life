import { useEffect, useState } from "react";

// Types a goal, holds it, deletes it, and moves to the next, after an optional `lead` on the same line
// ("Solve Problems of Life. Find a cure…"). The lead and the longest goal sit invisible in the same
// grid cell, so the text never jumps as lines wrap. Screen readers get the lead and every goal once,
// as plain text; with reduced motion the goals swap whole, without typing.

const TYPE_MS = 55;
const DELETE_MS = 28;
const HOLD_MS = 1700;
const GAP_MS = 350;
const SWAP_MS = 3200;

interface TypewriterProps {
  phrases: string[];
  /** For screen readers, with {goals}: "For example: …". */
  label: string;
  /** Text before the goal, in the same line and size: the heading the goal completes. */
  lead?: string;
  /** For the goal alone, e.g. its colour. */
  phraseClassName?: string;
  className?: string;
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

export function Typewriter({ phrases, label, lead, phraseClassName = "", className = "" }: TypewriterProps) {
  const [index, setIndex] = useState(0);
  const [length, setLength] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [still] = useState(reducedMotion);
  const phrase = phrases[index % phrases.length] ?? "";

  useEffect(() => {
    if (phrases.length === 0) return;
    if (still) {
      const id = setTimeout(() => setIndex((i) => (i + 1) % phrases.length), SWAP_MS);
      return () => clearTimeout(id);
    }
    let id: ReturnType<typeof setTimeout>;
    if (!deleting && length < phrase.length) id = setTimeout(() => setLength(length + 1), TYPE_MS);
    else if (!deleting) id = setTimeout(() => setDeleting(true), HOLD_MS);
    else if (length > 0) id = setTimeout(() => setLength(length - 1), DELETE_MS);
    else
      id = setTimeout(() => {
        setDeleting(false);
        setIndex((i) => (i + 1) % phrases.length);
      }, GAP_MS);
    return () => clearTimeout(id);
  }, [phrases.length, phrase.length, length, deleting, still]);

  const longest = phrases.reduce((a, b) => (b.length > a.length ? b : a), "");
  const shown = still ? phrase : phrase.slice(0, length);
  // The caret is an inline block, and a line may break before one: glue it to the last word so it
  // never wraps onto a line of its own.
  const cut = shown.lastIndexOf(" ") + 1;
  return (
    <span className={`grid ${className}`}>
      {lead && <span className="sr-only">{lead} </span>}
      <span className="sr-only">{label.replace("{goals}", phrases.join(" "))}</span>
      <span aria-hidden className="invisible [grid-area:1/1]">
        {lead && <>{lead} </>}
        <span className={phraseClassName}>{longest}</span>
      </span>
      <span aria-hidden className="[grid-area:1/1]">
        {lead && <>{lead} </>}
        <span data-typed className={phraseClassName}>
          {shown.slice(0, cut)}
          <span data-last-word className="whitespace-nowrap">
            {shown.slice(cut)}
            <span className="typewriter-caret ms-0.5 inline-block w-[0.08em] translate-y-[0.08em] bg-current align-baseline">&#8203;</span>
          </span>
        </span>
      </span>
    </span>
  );
}
