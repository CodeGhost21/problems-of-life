import type { Status } from "@/shared/design-system";

// A test rack of litmus strips. On load each strip is dipped in turn; that is the page's one motion.
const rack: { status: Status; dip: number }[] = [
  { status: "open", dip: 0.35 },
  { status: "proved", dip: 1 },
  { status: "open", dip: 0.7 },
  { status: "refuted", dip: 1 },
  { status: "open", dip: 0.15 },
  { status: "proved", dip: 1 },
  { status: "open", dip: 0.55 },
  { status: "proved", dip: 1 },
  { status: "open", dip: 0.9 },
];

const fill: Record<Status, string> = { open: "bg-litmus", proved: "bg-proved", refuted: "bg-refuted" };

export function DipRack({ label }: { label: string }) {
  return (
    <div role="img" aria-label={label} className="relative">
      <div className="flex h-72 items-end justify-between gap-2 px-3 sm:h-80 sm:gap-3">
        {rack.map((strip, i) => (
          <span
            key={i}
            className="relative block h-full w-full max-w-12 overflow-hidden rounded-t-sm bg-litmus-soft ring-1 ring-line"
            style={{ height: `${78 + ((i * 7) % 22)}%` }}
          >
            <span
              className={`dip absolute inset-x-0 bottom-0 origin-bottom ${fill[strip.status]}`}
              style={{ height: `${strip.dip * 100}%`, animationDelay: `${150 + i * 110}ms` }}
            />
          </span>
        ))}
      </div>
      {/* The rack the strips stand in. */}
      <div className="h-4 rounded-sm bg-ink" />
      <div className="mx-6 h-2 rounded-b-sm bg-muted-foreground/40" />
    </div>
  );
}
