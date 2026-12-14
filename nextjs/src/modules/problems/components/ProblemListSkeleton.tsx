/** Placeholder with the list's shape, shown for the moment the URL-specific part streams in. */
export function ProblemListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-hidden="true" className="animate-pulse motion-reduce:animate-none">
      <div className="h-11 w-full rounded-md bg-band" />
      <ul className="mt-8 divide-y divide-line border-y border-line">
        {Array.from({ length: rows }, (_, row) => (
          <li key={row} className="flex items-start gap-4 py-5">
            <div className="h-10 w-3.5 shrink-0 rounded-sm bg-band ring-1 ring-line" />
            <div className="w-full max-w-2xl space-y-2">
              <div className="h-3 w-20 rounded-sm bg-band" />
              <div className="h-4 w-2/3 rounded-sm bg-band" />
              <div className="h-3 w-full rounded-sm bg-band" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
