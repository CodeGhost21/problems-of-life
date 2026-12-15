// A person's profile in outline while it loads, laid out like ProfileView so nothing moves when it
// arrives: the picture, the name, rank and points, the stats, the trophies and badges, and the two lists.
// The handle from the address is the heading; the words for screen readers say it is loading.

import { Skeleton } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { achievementIds } from "../types";

interface ProfileSkeletonProps {
  handle: string;
  copy: Pick<Dictionary["profile"], "loading" | "rank" | "points" | "achievements" | "provedTitle" | "recentTitle">;
}

export function ProfileSkeleton({ handle, copy }: ProfileSkeletonProps) {
  const rows = (n: number) =>
    Array.from({ length: n }, (_, i) => (
      <li key={i} className="flex items-baseline justify-between gap-4 py-3">
        <Skeleton inline className="h-4 w-2/3" />
        <Skeleton inline className="h-3 w-16" />
      </li>
    ));

  return (
    <article className="pt-12" aria-busy>
      <p role="status" className="sr-only">{copy.loading}</p>
      <header className="flex flex-wrap items-center gap-6">
        <Skeleton className="size-24 rounded-full" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-3xl font-bold tracking-tight break-words sm:text-4xl">{handle}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <Skeleton inline className="h-3.5 w-32" />
            <Skeleton inline className="h-3.5 w-28" />
          </p>
        </div>
        <dl className="flex gap-8">
          {[copy.rank, copy.points].map((label) => (
            <div key={label}>
              <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{label}</dt>
              <dd className="mt-1 font-display text-3xl font-bold"><Skeleton inline className="h-8 w-14" /></dd>
            </div>
          ))}
        </dl>
        <Skeleton className="h-11 w-32" />
      </header>

      <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="rounded-lg border border-line bg-surface p-4">
            <p className="text-xs"><Skeleton inline className="h-3 w-16" /></p>
            <p className="mt-1 font-display text-2xl font-bold"><Skeleton inline className="h-6 w-8" /></p>
          </div>
        ))}
      </div>

      <section className="mt-14">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl font-bold">{copy.achievements.title}</h2>
          <p className="text-sm"><Skeleton inline className="h-3.5 w-20" /></p>
        </div>
        <p className="mt-2 max-w-prose text-muted-foreground">{copy.achievements.lede}</p>
        <ul className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {achievementIds.map((id) => (
            <li key={id} className="flex gap-4 rounded-lg border border-dashed border-line p-4">
              <Skeleton className="size-12 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="mt-2 h-3.5 w-full" />
                <Skeleton className="mt-1.5 h-3.5 w-4/5" />
                <Skeleton className="mt-2.5 h-3 w-16" />
                <Skeleton className="mt-4 h-1.5 w-full rounded-full" />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-14 grid grid-cols-1 gap-12 lg:grid-cols-2">
        <section>
          <h2 className="font-display text-xl font-bold">{copy.provedTitle}</h2>
          <ul className="mt-4 divide-y divide-line border-y border-line">{rows(3)}</ul>
        </section>
        <section>
          <h2 className="font-display text-xl font-bold">{copy.recentTitle}</h2>
          <ul className="mt-4 divide-y divide-line border-y border-line">{rows(3)}</ul>
        </section>
      </div>
    </article>
  );
}
