import { Skeleton } from "@/shared/design-system";

/** The mini board in outline while it loads, the size of what replaces it. */
export function BoardSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy className="rounded-xl border border-line bg-surface px-4 py-3">
      <p role="status" className="sr-only">{label}</p>
      <Skeleton className="h-4 w-44" />
      <div className="mt-3 flex flex-wrap gap-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-9 w-44 rounded-full" />)}</div>
    </div>
  );
}
