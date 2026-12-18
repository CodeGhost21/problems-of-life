import { useSearchParams } from "react-router";
import { useApiData, type ApiResult } from "@/shared/api";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { Fetched } from "@/modules/problems";
import { fetchStats } from "../lib/queue-api";
import { seriesOf } from "../lib/stats";
import { rangeFromParams, rangeToParams, statsQuery, utcDay, type StatsRange } from "../lib/stats-range";
import type { PipelineStats } from "../types";
import { OutcomeChart } from "./OutcomeChart";
import { StatsPeople } from "./StatsPeople";
import { StatsRangeControls } from "./StatsRangeControls";
import { StatsTotals } from "./StatsTotals";

interface QueueStatsProps {
  copy: Dictionary["queue"];
  load: Dictionary["problems"]["load"];
  locale: Locale;
  /** Today as a UTC day; tests fix it. */
  today?: string;
}

/**
 * What went through the pipelines over a range of days (GraphQL queueStats, persisted query QueueStats): totals per kind, a chart
 * per kind, and who sent them. The range lives in the address (?from=&to=&bucket=), so a view can be
 * shared. The last answer stays on screen while a new range loads.
 */
export function QueueStats({ copy, load, locale, today = utcDay(new Date()) }: QueueStatsProps) {
  const s = copy.stats;
  const [params, setParams] = useSearchParams();
  const range = rangeFromParams(params, today);
  const key = statsQuery(range);
  // Each answer carries the query it was for, so the page knows when what it shows is the last range's.
  const [state, reload] = useApiData(
    (): Promise<ApiResult<{ key: string; stats: PipelineStats }>> =>
      fetchStats(range).then((result) => (result.ok ? { ok: true, data: { key, stats: result.data } } : result)),
    key,
  );
  const loadingNew = state.kind === "ready" && state.data.key !== key;
  const change = (next: StatsRange) => setParams(rangeToParams(next, params), { replace: true, preventScrollReset: true });
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  const day = (value: string) => date.format(new Date(`${value}T00:00:00.000Z`));
  const time = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });

  const summary = (stats: PipelineStats) =>
    (range.bucket ? s.range.showing : s.range.picked)
      .replace("{from}", day(stats.from))
      .replace("{to}", day(stats.to))
      .replace("{bucket}", s.range.bucketNames[stats.bucket]);

  return (
    <section aria-labelledby="queue-stats-title" className="mt-12" data-queue-stats>
      <h2 id="queue-stats-title" className="font-display text-3xl font-bold">{s.title}</h2>
      <p className="mt-2 max-w-3xl text-muted-foreground">{s.lede}</p>
      <div className="mt-6">
        <StatsRangeControls copy={s.range} range={range} today={today} onChange={change} />
      </div>
      <Fetched state={state} reload={reload} copy={load} rows={6} className="mt-8">
        {({ stats }) => (
          <div aria-busy={loadingNew} className={`mt-6 transition-opacity ${loadingNew ? "opacity-60" : ""}`}>
            <p className="text-sm text-muted-foreground" data-stats-summary>
              {summary(stats)} {s.range.updated.replace("{time}", time.format(new Date(stats.generatedAt)))}
            </p>
            <p role="status" className={loadingNew ? "mt-1 text-sm font-semibold" : "sr-only"}>
              {loadingNew ? s.range.loading : ""}
            </p>
            <div className="mt-4">
              <StatsTotals copy={copy} locale={locale} kinds={stats.kinds} />
            </div>
            <div className="mt-8 grid gap-4">
              {stats.kinds.map((k) => (
                <OutcomeChart key={k.kind} copy={copy} locale={locale} kind={k.kind} bucket={stats.bucket} points={seriesOf(stats, k.kind)} />
              ))}
            </div>
            <div className="mt-10">
              <StatsPeople copy={copy} locale={locale} people={stats.people} peopleTotal={stats.peopleTotal} unattributed={stats.unattributed} />
            </div>
          </div>
        )}
      </Fetched>
    </section>
  );
}
