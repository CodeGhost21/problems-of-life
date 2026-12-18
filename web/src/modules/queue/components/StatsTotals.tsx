import type { Dictionary } from "@/shared/i18n/dictionaries";
import { durationWords, passRate, percent, shareOf, stackOrder, toneFill, toneOf } from "../lib/stats";
import type { StatsKindTotals } from "../types";

interface StatsTotalsProps {
  copy: Dictionary["queue"];
  locale: string;
  kinds: StatsKindTotals[];
}

/** One tile per kind: how many were sent, the share that passed, each outcome, repairs and decision times. */
export function StatsTotals({ copy, locale, kinds }: StatsTotalsProps) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {kinds.map((totals) => (
        <KindTile key={totals.kind} copy={copy} locale={locale} totals={totals} />
      ))}
    </div>
  );
}

function KindTile({ copy, locale, totals }: { copy: Dictionary["queue"]; locale: string; totals: StatsKindTotals }) {
  const s = copy.stats;
  const number = new Intl.NumberFormat(locale);
  const names = s.outcomes[totals.kind] as Record<string, string>;
  const rate = passRate(totals);
  const order = stackOrder(totals.kind);
  return (
    <section data-kind-totals={totals.kind} aria-label={copy.kinds[totals.kind]} className="rounded-lg border border-line bg-surface p-5">
      <h3 className="font-display text-xl font-bold">{copy.kinds[totals.kind]}</h3>
      <p className="mt-3 flex items-baseline gap-2">
        <span className="font-display text-5xl font-bold tabular-nums" data-sent>{number.format(totals.sent)}</span>
        <span className="text-muted-foreground">{s.sent}</span>
      </p>
      <p className="mt-1 text-sm" data-rate>
        {rate === null ? (
          <span className="text-muted-foreground">{s.noneDecided}</span>
        ) : (
          <>
            <span className="font-semibold tabular-nums">{percent(rate, locale)}</span> <span className="text-muted-foreground">{s.rate[totals.kind]}</span>
          </>
        )}
      </p>

      {/* The whole, split by outcome. The list under it names each part, so colour is never alone. */}
      <div className="mt-4 flex h-2 gap-0.5 overflow-hidden rounded-sm bg-muted" aria-hidden>
        {order.map((key) =>
          (totals.outcomes[key] ?? 0) > 0 ? (
            <div key={key} className={toneFill[toneOf(key)]} style={{ flexGrow: totals.outcomes[key] }} />
          ) : null,
        )}
      </div>
      <dl className="mt-3 grid gap-1.5 text-sm">
        {order.map((key) => {
          const n = totals.outcomes[key] ?? 0;
          return (
            <div key={key} data-outcome={key} className="flex items-center gap-2">
              <span aria-hidden className={`size-2.5 shrink-0 rounded-sm ${toneFill[toneOf(key)]}`} />
              <dt className="grow">{names[key] ?? key}</dt>
              <dd className="font-semibold tabular-nums">{number.format(n)}</dd>
              <dd className="w-24 text-end text-muted-foreground tabular-nums">{s.ofSent.replace("{share}", percent(shareOf(n, totals.sent), locale))}</dd>
            </div>
          );
        })}
        {totals.kind === "formalization" && (
          <div data-outcome="repaired" className="flex items-center gap-2 border-t border-line pt-1.5">
            <span aria-hidden className="size-2.5 shrink-0" />
            <dt className="grow">{s.repaired}</dt>
            <dd className="font-semibold tabular-nums">{number.format(totals.repaired)}</dd>
            <dd className="w-24 text-end text-muted-foreground tabular-nums">{s.ofSent.replace("{share}", percent(shareOf(totals.repaired, totals.sent), locale))}</dd>
          </div>
        )}
      </dl>

      <div className="mt-4 border-t border-line pt-3 text-sm" data-decision>
        <p className="font-semibold">{s.decisionTime}</p>
        {totals.medianDecisionSeconds === null ? (
          <p className="text-muted-foreground">{s.noDecisionTime}</p>
        ) : (
          <p className="text-muted-foreground">
            <span className="text-foreground">{s.median.replace("{time}", durationWords(totals.medianDecisionSeconds, locale))}</span>
            {totals.p90DecisionSeconds !== null && <> · {s.p90.replace("{time}", durationWords(totals.p90DecisionSeconds, locale))}</>}
            {" · "}
            {s.decided.replace("{count}", number.format(totals.decided))}
          </p>
        )}
      </div>
    </section>
  );
}
