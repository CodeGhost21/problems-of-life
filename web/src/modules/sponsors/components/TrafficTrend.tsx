import { useId, useState } from "react";
import { useApiData } from "@/shared/api";
import { Badge, Skeleton } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { longDate } from "@/shared/long-date";
import { fetchTraffic, linePoints, trafficRanges, type TrafficRange } from "../lib/traffic";

interface TrafficTrendProps {
  copy: Dictionary["sponsor"]["traffic"];
  locale: string;
}

const width = 600;
const height = 160;

/**
 * Visitors and page views a day over the last 30 or 90 days: an inline SVG chart with a title, a
 * summary and a hidden table, the totals, and the change against the period before. Sample numbers
 * (source "mock") carry a "Sample data" badge and a note. Hidden when the API is off or fails.
 */
export function TrafficTrend({ copy, locale }: TrafficTrendProps) {
  const [days, setDays] = useState<TrafficRange>(30);
  const [state] = useApiData(() => fetchTraffic(days), `traffic-${days}`);
  const id = useId();
  if (state.kind === "off" || state.kind === "error") return null;

  const number = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, { maximumFractionDigits: 1, signDisplay: "exceptZero" });
  const fill = (text: string, values: Record<string, string>) => text.replace(/\{(\w+)\}/g, (all, key: string) => values[key] ?? all);

  return (
    <section aria-labelledby={`${id}-title`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 id={`${id}-title`} className="font-display text-xl font-bold">{copy.title}</h2>
        {state.kind === "ready" && state.data.source === "mock" && (
          <Badge variant="outline" className="rounded-sm border-refuted/40 text-refuted">{copy.sample}</Badge>
        )}
        <div role="group" aria-label={copy.rangeLabel} className="ms-auto inline-flex rounded-lg border border-line bg-surface p-1">
          {trafficRanges.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={days === value}
              onClick={() => setDays(value)}
              className={`inline-flex min-h-9 items-center rounded-md px-3 text-sm font-semibold ${
                days === value ? "bg-litmus-soft text-litmus" : "text-muted-foreground hover:text-ink"
              }`}
            >
              {copy.range[String(value) as "30" | "90"]}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-2 text-muted-foreground">{copy.lede}</p>
      {state.kind === "ready" && state.data.source === "mock" && <p className="mt-1 text-sm text-muted-foreground">{copy.sampleNote}</p>}

      {state.kind === "loading" && (
        // The two totals and the chart in outline, the size they will be.
        <div aria-busy>
          <p role="status" className="sr-only">{copy.title}</p>
          <dl className="mt-6 grid grid-cols-2 gap-4">
            {[[copy.visitors, "text-litmus"], [copy.pageViews, "text-muted-foreground"]].map(([label, line]) => (
              <div key={label} className="rounded-lg border border-line bg-surface p-4">
                <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span aria-hidden className={`h-0.5 w-4 bg-current ${line}`} />
                  {label}
                </dt>
                <dd className="mt-1 font-display text-3xl font-bold"><Skeleton inline className="h-7 w-20" /></dd>
                <dd className="mt-1 text-sm"><Skeleton inline className="h-3.5 w-40 max-w-full" /></dd>
              </div>
            ))}
          </dl>
          <Skeleton className="mt-4 h-40 w-full" />
        </div>
      )}
      {state.kind === "ready" && state.data.days.length > 0 && (() => {
        const report = state.data;
        const first = report.days[0];
        const last = report.days[report.days.length - 1];
        const max = Math.max(...report.days.map((d) => d.pageViews), ...report.days.map((d) => d.visitors));
        const visitors = linePoints(report.days.map((d) => d.visitors), max, width, height);
        const pageViews = linePoints(report.days.map((d) => d.pageViews), max, width, height);
        const summary = fill(copy.summary, {
          days: String(days),
          visitors: number.format(report.totals.visitors),
          pageViews: number.format(report.totals.pageViews),
          first: number.format(first.visitors),
          firstDate: longDate(first.date, locale),
          last: number.format(last.visitors),
          lastDate: longDate(last.date, locale),
        });
        const totals = [
          { label: copy.visitors, value: report.totals.visitors, change: report.change.visitors, line: "text-litmus" },
          { label: copy.pageViews, value: report.totals.pageViews, change: report.change.pageViews, line: "text-muted-foreground" },
        ];
        return (
          <>
            <dl className="mt-6 grid grid-cols-2 gap-4">
              {totals.map((t) => (
                <div key={t.label} className="rounded-lg border border-line bg-surface p-4">
                  <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span aria-hidden className={`h-0.5 w-4 bg-current ${t.line}`} />
                    {t.label}
                  </dt>
                  <dd className="mt-1 font-display text-3xl font-bold tabular-nums">{number.format(t.value)}</dd>
                  {t.change !== null && (
                    <dd className="mt-1 text-sm text-muted-foreground">
                      {fill(copy.change, { change: `${percent.format(t.change)}%`, days: String(days) })}
                    </dd>
                  )}
                </div>
              ))}
            </dl>
            <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label={summary} className="mt-4 h-40 w-full">
              <title>{fill(copy.chartTitle, { days: String(days) })}</title>
              <polygon points={`0,${height} ${visitors} ${width},${height}`} className="text-litmus" fill="currentColor" fillOpacity={0.12} />
              <polyline points={pageViews} className="text-muted-foreground" fill="none" stroke="currentColor" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
              <polyline points={visitors} className="text-litmus" fill="none" stroke="currentColor" strokeWidth={2} vectorEffect="non-scaling-stroke" />
            </svg>
            <table className="sr-only">
              <caption>{fill(copy.chartTitle, { days: String(days) })}</caption>
              <thead>
                <tr><th scope="col">{copy.date}</th><th scope="col">{copy.visitors}</th><th scope="col">{copy.pageViews}</th></tr>
              </thead>
              <tbody>
                {report.days.map((d) => (
                  <tr key={d.date}><th scope="row">{d.date}</th><td>{d.visitors}</td><td>{d.pageViews}</td></tr>
                ))}
              </tbody>
            </table>
          </>
        );
      })()}
    </section>
  );
}
