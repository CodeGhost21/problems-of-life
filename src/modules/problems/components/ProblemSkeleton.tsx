import { Skeleton } from "@/shared/design-system";

/** Placeholder with the problem page's shape, shown for the moment its URL-specific part streams in. */
export function ProblemSkeleton() {
  return (
    <div aria-hidden="true" className="pt-8 *:motion-reduce:animate-none">
      <Skeleton className="h-4 w-24 rounded-sm" />
      <div className="mt-6 flex items-start gap-6 sm:gap-8">
        <Skeleton className="h-40 w-12 shrink-0 rounded-sm ring-1 ring-line" />
        <div className="w-full max-w-2xl space-y-3">
          <Skeleton className="h-4 w-32 rounded-sm" />
          <Skeleton className="h-12 w-full rounded-sm" />
          <Skeleton className="h-12 w-2/3 rounded-sm" />
        </div>
      </div>
    </div>
  );
}
