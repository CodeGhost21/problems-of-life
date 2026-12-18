import { useState, type FormEvent } from "react";
import { Button, Input } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { bucketAllowed, matchPreset, presetRange, rangePresets, rangeProblem, type RangeProblem, type StatsRange } from "../lib/stats-range";
import type { StatsBucket } from "../types";

interface StatsRangeControlsProps {
  copy: Dictionary["queue"]["stats"]["range"];
  range: StatsRange;
  today: string;
  onChange: (range: StatsRange) => void;
}

const bucketChoices: readonly (StatsBucket | "auto")[] = ["auto", "day", "week", "month"];

/** One row of choices above the charts: a ready-made range, two dates, and how to group the days. */
export function StatsRangeControls({ copy, range, today, onChange }: StatsRangeControlsProps) {
  const preset = matchPreset(range, today);
  // The two date fields hold what is typed until Show; they start again from the range when it changes.
  const [draft, setDraft] = useState({ from: range.from, to: range.to, of: `${range.from}:${range.to}` });
  const [problem, setProblem] = useState<RangeProblem | null>(null);
  if (draft.of !== `${range.from}:${range.to}`) {
    setDraft({ from: range.from, to: range.to, of: `${range.from}:${range.to}` });
    setProblem(null);
  }

  const keepBucket = (next: Pick<StatsRange, "from" | "to">): StatsRange => ({
    ...next,
    bucket: range.bucket && bucketAllowed(range.bucket, next) ? range.bucket : null,
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = rangeProblem(draft.from, draft.to);
    setProblem(found);
    if (!found) onChange(keepBucket({ from: draft.from, to: draft.to }));
  }

  return (
    <div className="flex flex-wrap items-end gap-x-8 gap-y-5" data-stats-controls>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">{copy.label}</legend>
        <div className="flex flex-wrap gap-2">
          {rangePresets.map((p) => (
            <Button
              key={p.key}
              type="button"
              size="sm"
              variant={preset === p.key ? "default" : "outline"}
              aria-pressed={preset === p.key}
              data-preset={p.key}
              onClick={() => onChange(keepBucket(presetRange(p.key, today)))}
            >
              {copy.presets[p.key]}
            </Button>
          ))}
        </div>
      </fieldset>

      <form onSubmit={submit} aria-label={copy.custom} className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-sm font-semibold">
          {copy.from}
          <Input
            type="date"
            name="from"
            className="h-10 w-40"
            value={draft.from}
            max={today}
            aria-invalid={problem !== null}
            onChange={(e) => setDraft({ ...draft, from: e.target.value })}
          />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          {copy.to}
          <Input
            type="date"
            name="to"
            className="h-10 w-40"
            value={draft.to}
            max={today}
            aria-invalid={problem !== null}
            onChange={(e) => setDraft({ ...draft, to: e.target.value })}
          />
        </label>
        <Button type="submit" size="sm" variant="outline">{copy.apply}</Button>
        {problem && (
          <p role="alert" className="basis-full text-sm text-destructive">{copy.problems[problem]}</p>
        )}
      </form>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">{copy.bucket}</legend>
        <div className="flex flex-wrap gap-2">
          {bucketChoices.map((choice) => {
            const chosen = choice === "auto" ? range.bucket === null : range.bucket === choice;
            const allowed = choice === "auto" || bucketAllowed(choice, range);
            return (
              <Button
                key={choice}
                type="button"
                size="sm"
                variant={chosen ? "default" : "outline"}
                aria-pressed={chosen}
                data-bucket={choice}
                disabled={!allowed}
                title={allowed ? undefined : copy.dayTooLong}
                onClick={() => onChange({ ...range, bucket: choice === "auto" ? null : choice })}
              >
                {copy.buckets[choice]}
              </Button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}
