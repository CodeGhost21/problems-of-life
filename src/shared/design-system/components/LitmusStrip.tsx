import type { Status } from "./StatusBadge";

interface LitmusStripProps {
  status: Status;
  /** How far the strip is dipped, 0 to 1. Proved and refuted strips are always full. */
  progress?: number;
  size?: "sm" | "lg";
}

const fill: Record<Status, string> = {
  open: "bg-litmus",
  proved: "bg-proved",
  refuted: "bg-refuted",
};

/** The site's status mark: a strip of litmus paper. Decorative; pair it with a StatusBadge. */
export function LitmusStrip({ status, progress = 0.3, size = "sm" }: LitmusStripProps) {
  const dipped = status === "open" ? Math.min(Math.max(progress, 0), 1) : 1;
  return (
    <span
      aria-hidden="true"
      className={`relative block shrink-0 overflow-hidden rounded-sm bg-litmus-soft ring-1 ring-line ${
        size === "lg" ? "h-40 w-12" : "h-10 w-3.5"
      }`}
    >
      <span
        className={`absolute inset-x-0 bottom-0 transition-[height] duration-700 ${fill[status]}`}
        style={{ height: `${dipped * 100}%` }}
      />
    </span>
  );
}
