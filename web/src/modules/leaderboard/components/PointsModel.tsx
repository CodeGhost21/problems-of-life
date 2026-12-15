import { useState } from "react";
import type { Tier } from "@/modules/wallet";
import { Button, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { boosted } from "../lib/highlights";

const pointUnit = 100;
const minBudget = 1_000;
const maxBudget = 5_000_000;
const maxReductionPoints = 10_000;
const pointsPerReducer = 5;
const heading = "font-display text-xl font-bold tracking-tight";
const field = "flex min-w-0 flex-col gap-2 text-sm font-medium";
const control = "w-full min-h-11";
const card = "rounded-xl border border-line bg-surface p-5 sm:p-7";
const calculatorCard = `flex flex-col gap-6 lg:row-span-3 lg:grid lg:grid-rows-subgrid ${card}`;
const body = "text-sm leading-relaxed text-muted-foreground";

function reductionPool(budget: number, reducers: number) {
  const points = Math.min(budget * pointUnit / 10, maxReductionPoints * pointUnit,
    Math.min(reducers, maxReductionPoints / pointsPerReducer) * pointsPerReducer * pointUnit);
  const lowShare = reducers > 0 ? Math.floor(points / reducers) : 0;
  const highShare = reducers > 0 && points % reducers !== 0 ? lowShare + 1 : lowShare;
  return { points, lowShare, highShare };
}

export function PointsModel({
  copy, locale, tiers, starMultiplier,
}: { copy: Dictionary["leaderboard"]["pointsModel"]; locale: string; tiers: readonly Tier[]; starMultiplier: number }) {
  const [basis, setBasis] = useState("people");
  const [reachText, setReach] = useState("1000000");
  const [severity, setSeverity] = useState("1");
  const [foundation, setFoundation] = useState("1000");
  const [proofText, setProof] = useState<string | null>(null);
  const [tinyTier, setTinyTier] = useState("none");
  const [starred, setStarred] = useState(false);
  const [budgetText, setBudget] = useState<string | null>(null);
  const [reducersText, setReducers] = useState("300");

  const reach = Number(reachText);
  const humanBudget = Number.isSafeInteger(reach) && reach > 0
    ? Math.min(maxBudget, Math.max(minBudget, Math.round(10_000 * Math.sqrt(reach / 10_000) * Number(severity))))
    : null;
  const estimate = basis === "people" ? humanBudget : Number(foundation);
  const estimateText = estimate == null ? "" : String(estimate);

  const proofInput = proofText ?? estimateText;
  const proof = Number(proofInput);
  const validProof = proofInput !== "" && Number.isFinite(proof) && proof >= 0 && proof <= maxBudget;
  const tiny = tiers.find((tier) => String(tier.min) === tinyTier)?.boost ?? 1;
  const star = starred && starMultiplier > 0 ? starMultiplier : 1;
  const combined = tiny * star;

  const budgetInput = budgetText ?? estimateText;
  const budget = Number(budgetInput);
  const reducers = Number(reducersText);
  const validPool = budgetInput !== "" && reducersText !== "" && Number.isInteger(budget) &&
    budget >= minBudget && budget <= maxBudget && Number.isSafeInteger(reducers + 1) && reducers >= 0;
  const pool = reductionPool(budget, reducers);
  const nextPool = reductionPool(budget, reducers + 1);
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const formatShare = ({ lowShare, highShare }: ReturnType<typeof reductionPool>) => {
    const low = number.format(lowShare / pointUnit);
    if (lowShare === highShare) return low;
    return copy.range.replace("{min}", low).replace("{max}", number.format(highShare / pointUnit));
  };
  const impact = copy.impact;
  const proofCopy = copy.proof;

  return (
    <section id="points-model" aria-labelledby="points-model-title" className="scroll-mt-28 md:scroll-mt-16">
      <h2 id="points-model-title" className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{copy.title}</h2>
      <p className="mt-3 max-w-prose text-muted-foreground">{copy.summary}</p>

      <div className="mt-6 grid gap-6 sm:mt-8 lg:grid-cols-2">
        <section className={calculatorCard}>
          <header>
            <h3 className={heading}>{impact.title}</h3>
            <p className={`mt-2 ${body}`}>{impact.lede}</p>
          </header>
          <div className="grid content-start gap-5">
            <div className={field}>
              <label htmlFor="impact-basis">{impact.basis}</label>
              <Select value={basis} onValueChange={setBasis}>
                <SelectTrigger id="impact-basis" className={control}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="people">{impact.people}</SelectItem>
                  <SelectItem value="foundation">{impact.foundation}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {basis === "people" ? (
              <>
                <label className={field}>
                  <span>{impact.reach}</span>
                  <Input className={control} type="number" min={1} step={1} value={reachText} onChange={(event) => setReach(event.target.value)} />
                </label>
                <div className={field}>
                  <label htmlFor="impact-severity">{impact.severity}</label>
                  <Select value={severity} onValueChange={setSeverity}>
                    <SelectTrigger id="impact-severity" className={control}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0.5">{impact.modest}</SelectItem>
                      <SelectItem value="1">{impact.substantial}</SelectItem>
                      <SelectItem value="1.5">{impact.severe}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <p className="text-xs text-muted-foreground">{impact.formula}</p>
              </>
            ) : (
              <div className={field}>
                <label htmlFor="impact-foundation">{impact.level}</label>
                <Select value={foundation} onValueChange={setFoundation}>
                  <SelectTrigger id="impact-foundation" className={control}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1000">{impact.standalone}</SelectItem>
                    <SelectItem value="10000">{impact.prerequisite}</SelectItem>
                    <SelectItem value="50000">{impact.dependency}</SelectItem>
                    <SelectItem value="100000">{impact.crossField}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            <p className="text-xs text-muted-foreground">{impact.evidence}</p>
          </div>
          <div aria-live="polite" aria-atomic="true">
            <div className="h-full rounded-lg bg-litmus-soft p-4 sm:p-5">
              {estimate == null ? (
                <p className="text-sm">{impact.invalid}</p>
              ) : (
                <dl>
                  <dt className="text-sm font-medium">{impact.estimate}</dt>
                  <dd className="mt-1 font-display text-3xl font-bold text-litmus tabular-nums">{number.format(estimate)}</dd>
                </dl>
              )}
            </div>
          </div>
        </section>

        <section className={calculatorCard}>
          <header>
            <h3 className={heading}>{proofCopy.title}</h3>
            <p className={`mt-2 ${body}`}>{proofCopy.lede}</p>
          </header>
          <div className="grid content-start justify-items-start gap-5 [&>label]:w-full [&>div]:w-full">
            <label className={field}>
              <span>{proofCopy.base}</span>
              <Input className={control} type="number" min={0} max={maxBudget} step={0.01} value={proofInput} onChange={(event) => setProof(event.target.value)} />
            </label>
            {tiers.length > 0 && (
              <div className={field}>
                <label htmlFor="proof-tier">{proofCopy.tiny}</label>
                <Select value={tinyTier} onValueChange={setTinyTier}>
                  <SelectTrigger id="proof-tier" className={control}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{proofCopy.noTiny}</SelectItem>
                    {tiers.map((tier) => (
                      <SelectItem key={tier.min} value={String(tier.min)}>
                        {proofCopy.tier.replace("{amount}", number.format(tier.min)).replace("{boost}", number.format(tier.boost))}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {starMultiplier > 0 && (
              <Button variant={starred ? "default" : "outline"} aria-pressed={starred} onClick={() => setStarred(!starred)}>
                {proofCopy.star.replace("{boost}", number.format(starMultiplier))}
              </Button>
            )}
          </div>
          <div aria-live="polite" aria-atomic="true">
            <div className="h-full rounded-lg bg-litmus-soft p-4 sm:p-5">
              {validProof ? (
                <dl className="grid gap-4 min-[360px]:grid-cols-2">
                  <div>
                    <dt className="text-sm font-medium">{proofCopy.total}</dt>
                    <dd className="mt-1 font-display text-3xl font-bold text-litmus tabular-nums">{number.format(boosted(proof, combined))}</dd>
                  </div>
                  <div>
                    <dt className="text-sm font-medium">{proofCopy.multiplier}</dt>
                    <dd className="mt-1 font-display text-3xl font-bold text-litmus tabular-nums">{number.format(combined)}×</dd>
                  </div>
                </dl>
              ) : <p className="text-sm">{proofCopy.invalid}</p>}
            </div>
          </div>
        </section>
      </div>

      <section className={`mt-6 ${card}`}>
        <h3 className={heading}>{copy.calculator}</h3>
        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-10">
          <div className={`max-w-prose space-y-4 ${body}`}>
            <p>{copy.reductionSummary}</p>
            <p className="border-s-2 border-litmus/50 ps-4">{copy.reductionExample}</p>
            <p>{copy.reductionCredit}</p>
            <p>{copy.reductionPool}</p>
          </div>
          <div className="border-t border-line pt-5 lg:border-s lg:border-t-0 lg:ps-6 lg:pt-0">
            <h4 className="font-display text-lg font-bold">{copy.estimateShare}</h4>
            <p className={`mt-2 ${body}`}>{copy.reductionInputs}</p>
            <div className="mt-5 grid gap-5 sm:max-lg:grid-cols-2">
              <label className={field}>
                <span>{copy.budget}</span>
                <Input className={control} type="number" min={minBudget} max={maxBudget} step={1} value={budgetInput} onChange={(event) => setBudget(event.target.value)} />
              </label>
              <label className={field}>
                <span>{copy.reducers}</span>
                <Input className={control} type="number" min={0} step={1} value={reducersText} onChange={(event) => setReducers(event.target.value)} />
              </label>
            </div>
          </div>
        </div>
        <div className="mt-6 rounded-lg bg-litmus-soft p-4 sm:p-5" aria-live="polite" aria-atomic="true">
          {validPool ? (
            <dl className="grid gap-4 sm:grid-cols-3">
              <div>
                <dt className="text-sm font-medium">{copy.pool}</dt>
                <dd className="mt-1 font-display text-2xl font-bold text-litmus tabular-nums">{number.format(pool.points / pointUnit)}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium">{copy.share}</dt>
                <dd className="mt-1 font-display text-2xl font-bold text-litmus tabular-nums">{formatShare(pool)}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium">{copy.nextShare}</dt>
                <dd className="mt-1 font-display text-2xl font-bold text-litmus tabular-nums">{formatShare(nextPool)}</dd>
              </div>
            </dl>
          ) : <p className="text-sm">{copy.invalid}</p>}
        </div>
      </section>
      <a href="/points-model.md" className="mt-5 inline-block font-semibold text-litmus underline underline-offset-4">{copy.documentation}</a>
    </section>
  );
}
