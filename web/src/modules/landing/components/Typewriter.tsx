import { useEffect, useState } from "react";

// Types a goal, holds it, deletes it, and moves to the next. The longest goal sits invisible in the
// same grid cell, so the hero never jumps as the text changes length. Screen readers get every goal
// once, as plain text; with reduced motion the goals swap whole, without typing.

const TYPE_MS = 55;
const DELETE_MS = 28;
const HOLD_MS = 1700;
const GAP_MS = 350;
const SWAP_MS = 3200;

interface TypewriterProps {
  phrases: string[];
  /** For screen readers, with {goals}: "For example: …". */
  label: string;
  className?: string;
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

export function Typewriter({ phrases, label, className = "" }: TypewriterProps) {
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
  return (
    <span className={`grid ${className}`}>
      <span className="sr-only">{label.replace("{goals}", phrases.join(" "))}</span>
      <span aria-hidden className="invisible [grid-area:1/1]">{longest}</span>
      <span aria-hidden data-typed className="[grid-area:1/1]">
        {shown}
        <span className="typewriter-caret ms-0.5 inline-block w-[0.08em] translate-y-[0.08em] self-stretch bg-current align-baseline">&#8203;</span>
      </span>
    </span>
  );
}
