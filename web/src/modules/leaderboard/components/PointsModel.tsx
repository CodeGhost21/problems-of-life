import { useState } from "react";
import { Input } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";

const pointUnit = 100;
const maxReductionPoints = 10_000;
const pointsPerReducer = 5;

function reductionPool(budget: number, reducers: number) {
  const points = Math.min(budget * pointUnit / 10, maxReductionPoints * pointUnit,
    Math.min(reducers, maxReductionPoints / pointsPerReducer) * pointsPerReducer * pointUnit);
  const lowShare = reducers > 0 ? Math.floor(points / reducers) : 0;
  const highShare = reducers > 0 && points % reducers !== 0 ? lowShare + 1 : lowShare;
  return { points, lowShare, highShare };
}

export function PointsModel({ copy, locale }: { copy: Dictionary["leaderboard"]["pointsModel"]; locale: string }) {
  const [budgetText, setBudget] = useState("1000000");
  const [reducersText, setReducers] = useState("300");
  const budget = Number(budgetText);
  const reducers = Number(reducersText);
  const valid = budgetText !== "" && reducersText !== "" && Number.isInteger(budget) &&
    budget >= 1_000 && budget <= 5_000_000 && Number.isSafeInteger(reducers + 1) && reducers >= 0;
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const formatShare = ({ lowShare, highShare }: ReturnType<typeof reductionPool>) => {
    const low = number.format(lowShare / pointUnit);
    if (lowShare === highShare) return low;
    return copy.range.replace("{min}", low).replace("{max}", number.format(highShare / pointUnit));
  };

  return (
    <section id="points-model" aria-labelledby="points-model-title" className="mt-16 scroll-mt-28 border-t border-line pt-8 md:scroll-mt-16">
      <h2 id="points-model-title" className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{copy.title}</h2>
      <p className="mt-3 max-w-prose text-muted-foreground">{copy.summary}</p>
      <a href="/points-model.md" className="mt-3 inline-block font-semibold text-litmus underline underline-offset-4">{copy.documentation}</a>

      <div className="mt-6 rounded-lg border border-line bg-surface p-5 sm:p-6">
        <h3 className="font-display text-xl font-bold">{copy.calculator}</h3>
        <div className="mt-4 grid max-w-xl gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5 text-sm font-medium">
            <span>{copy.budget}</span>
            <Input type="number" min={1_000} max={5_000_000} step={1} value={budgetText} onChange={(event) => setBudget(event.target.value)} />
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            <span>{copy.reducers}</span>
            <Input type="number" min={0} step={1} value={reducersText} onChange={(event) => setReducers(event.target.value)} />
          </label>
        </div>
        <div className="mt-5" aria-live="polite" aria-atomic="true">
          {valid ? (
            <dl className="grid gap-4 sm:grid-cols-3">
              <div>
                <dt className="text-sm text-muted-foreground">{copy.pool}</dt>
                <dd className="mt-1 font-display text-2xl font-bold tabular-nums">{number.format(reductionPool(budget, reducers).points / pointUnit)}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">{copy.share}</dt>
                <dd className="mt-1 font-display text-2xl font-bold tabular-nums">{formatShare(reductionPool(budget, reducers))}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">{copy.nextShare}</dt>
                <dd className="mt-1 font-display text-2xl font-bold tabular-nums">{formatShare(reductionPool(budget, reducers + 1))}</dd>
              </div>
            </dl>
          ) : <p className="text-sm text-muted-foreground">{copy.invalid}</p>}
        </div>
      </div>
    </section>
  );
}
