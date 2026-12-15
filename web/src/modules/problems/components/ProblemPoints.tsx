import { ProblemPointsDocument, useQuery } from "@/shared/graphql";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";

export function ProblemPoints({ id, copy, locale }: { id: string; copy: Dictionary["problem"]["points"]; locale: Locale }) {
  // The problem page's query primes this, so it asks nothing there.
  const { state } = useQuery(ProblemPointsDocument, { id });
  if (state.kind !== "ready" || !state.data.problemPoints) return null;
  const { budget, reviewed, reason, source } = state.data.problemPoints;
  const label = reviewed ? copy.budget : copy.defaultBudget;
  return (
    <dl className="self-start rounded-lg border border-line bg-surface p-4">
      <div>
        <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{copy.title}</dt>
        <dd className="mt-1 font-semibold">{label.replace("{points}", new Intl.NumberFormat(locale).format(budget))}</dd>
      </div>
      {reason && <div className="mt-2 text-sm"><dt className="sr-only">{copy.rationale}</dt><dd>{reason}</dd></div>}
      {source && <div className="mt-2 break-words text-sm text-muted-foreground"><dt className="inline font-semibold">{copy.source} </dt><dd className="inline">{source}</dd></div>}
    </dl>
  );
}
