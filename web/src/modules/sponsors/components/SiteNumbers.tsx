import { formatCents, useApiData } from "@/shared/api";
import { Skeleton } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { fetchStats } from "../lib/sponsors-api";
import type { SiteStats } from "../types";

interface SiteNumbersProps {
  copy: Dictionary["sponsor"]["numbers"];
  locale: string;
}

// The order they are shown in. Every one is counted by the server, none is estimated.
const figures = ["users", "solvers", "answers", "provedAnswers", "problems", "communityProblems", "votes", "bountyCents", "sponsors", "wallets"] as const satisfies readonly (keyof SiteStats)[];

/** The site's live numbers from GET /api/stats. Hidden when stats are off on the server. */
export function SiteNumbers({ copy, locale }: SiteNumbersProps) {
  const [state] = useApiData(fetchStats, "stats");
  if (state.kind === "off") return null;
  if (state.kind === "error") return <p className="text-muted-foreground">{copy.unavailable}</p>;

  // While loading: the same boxes and labels, with a bar for each number and for the date line.
  const number = new Intl.NumberFormat(locale);
  const stats = state.kind === "ready" ? state.data : null;
  return (
    <div aria-busy={!stats}>
      {!stats && <p role="status" className="sr-only">{copy.title}</p>}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {figures.map((key) => (
          <div key={key} className="rounded-lg border border-line bg-surface p-4">
            <dt className="text-sm text-muted-foreground">{copy[key]}</dt>
            <dd className="mt-1 font-display text-2xl font-bold tabular-nums">
              {!stats ? <Skeleton inline className="h-6 w-16" /> : key === "bountyCents" ? formatCents(stats[key], locale) : number.format(stats[key])}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-muted-foreground">
        {stats ? (
          copy.updated.replace("{date}", new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(stats.updatedAt)))
        ) : (
          <Skeleton inline className="h-3.5 w-48" />
        )}
      </p>
    </div>
  );
}
