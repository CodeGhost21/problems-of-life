import { useId } from "react";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { bucketDate, niceCeiling, stackOrder, toneFill, toneOf } from "../lib/stats";
import type { StatsBucket, StatsKind, StatsSeriesPoint } from "../types";

interface OutcomeChartProps {
  copy: Dictionary["queue"];
  locale: string;
  kind: StatsKind;
  bucket: StatsBucket;
  points: StatsSeriesPoint[];
}

/** Above this many bars they sit 1px apart instead of 2px, so a year of days still fits. */
const denseAt = 60;

/**
 * One kind over time: a bar per bucket, stacked by outcome from the baseline up (decided first, waiting
 * on top). A legend names the outcomes, each bar says its numbers on hover and on focus, and the same
 * numbers are in a table under it.
 */
export function OutcomeChart({ copy, locale, kind, bucket, points }: OutcomeChartProps) {
  const s = copy.stats;
  const titleId = useId();
  const number = new Intl.NumberFormat(locale);
  const names = s.outcomes[kind] as Record<string, string>;
  const order = stackOrder(kind);
  const top = niceCeiling(Math.max(0, ...points.map((p) => p.sent)));
  const dense = points.length > denseAt;
  const when = (start: string, long = false) => {
    const date = bucketDate(start, bucket, locale, long);
    return bucket === "week" ? s.chart.weekOf.replace("{date}", date) : date;
  };
  const describe = (p: StatsSeriesPoint) =>
    [
      s.chart.bar.replace("{date}", when(p.start, true)).replace("{sent}", number.format(p.sent)),
      ...order.map((key) => `${names[key] ?? key} ${number.format(p.outcomes[key] ?? 0)}`),
      ...(kind === "formalization" ? [`${s.repaired} ${number.format(p.repaired)}`] : []),
    ].join(", ");
  const ticks = [top, top / 2, 0];
  const labelled = points.length > 0 ? [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])] : [];
  const title = s.chart.title.replace("{kind}", copy.kinds[kind]).replace("{bucket}", s.range.bucketNames[bucket]);

  return (
    <figure data-chart={kind} aria-labelledby={titleId} className="rounded-lg border border-line bg-surface p-5">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h3 id={titleId} className="font-display text-xl font-bold">{title}</h3>
        <ul aria-label={s.chart.legend} className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {order.map((key) => (
            <li key={key} className="flex items-center gap-1.5">
              <span aria-hidden className={`size-2.5 rounded-sm ${toneFill[toneOf(key)]}`} />
              {names[key] ?? key}
            </li>
          ))}
        </ul>
      </figcaption>

      {points.every((p) => p.sent === 0) ? (
        <p className="mt-5 border-y border-line py-8 text-sm text-muted-foreground">{s.chart.empty}</p>
      ) : (
      <div className="mt-5 grid grid-cols-[auto_1fr] gap-x-2">
        {/* The axis: what the bars count, and three round values. */}
        <div className="relative h-40 w-8 text-end text-xs text-muted-foreground tabular-nums" aria-hidden>
          {ticks.map((t) => (
            <span key={t} className="absolute end-0 -translate-y-1/2" style={{ top: `${100 - (t / top) * 100}%` }}>
              {number.format(t)}
            </span>
          ))}
        </div>
        <div className="relative h-40">
          {ticks.map((t) => (
            <div key={t} aria-hidden className="absolute inset-x-0 border-t border-line" style={{ top: `${100 - (t / top) * 100}%` }} />
          ))}
          <ol className={`relative flex h-full items-end ${dense ? "gap-px" : "gap-0.5"}`} aria-label={s.chart.axis}>
            {points.map((p, i) => {
              const side = i < points.length / 3 ? "start-0" : i > (points.length * 2) / 3 ? "end-0" : "start-1/2 -translate-x-1/2 rtl:translate-x-1/2";
              const label = describe(p);
              return (
                <li
                  key={p.start}
                  data-bar={p.start}
                  tabIndex={0}
                  aria-label={label}
                  className="group relative flex h-full min-w-0 flex-1 flex-col justify-end outline-none focus-visible:bg-muted hover:bg-muted"
                >
                  <div className="flex flex-col-reverse gap-px overflow-hidden rounded-t-sm" style={{ height: `${(p.sent / top) * 100}%` }}>
                    {order.map((key) =>
                      (p.outcomes[key] ?? 0) > 0 ? <div key={key} className={`min-h-px ${toneFill[toneOf(key)]}`} style={{ flexGrow: p.outcomes[key] }} /> : null,
                    )}
                  </div>
                  <div
                    aria-hidden
                    className={`pointer-events-none absolute bottom-full z-10 mb-2 hidden w-56 rounded-md border border-line bg-popover p-3 text-xs shadow-lg group-hover:block group-focus-visible:block ${side}`}
                  >
                    <p className="font-semibold">{s.chart.bar.replace("{date}", when(p.start, true)).replace("{sent}", number.format(p.sent))}</p>
                    <ul className="mt-1.5 grid gap-1">
                      {order.map((key) => (
                        <li key={key} className="flex items-center gap-1.5">
                          <span aria-hidden className={`size-2 rounded-sm ${toneFill[toneOf(key)]}`} />
                          <span className="grow">{names[key] ?? key}</span>
                          <span className="tabular-nums">{number.format(p.outcomes[key] ?? 0)}</span>
                        </li>
                      ))}
                      {kind === "formalization" && (
                        <li className="flex items-center gap-1.5 text-muted-foreground">
                          <span aria-hidden className="size-2" />
                          <span className="grow">{s.repaired}</span>
                          <span className="tabular-nums">{number.format(p.repaired)}</span>
                        </li>
                      )}
                    </ul>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
        <div />
        <div className="relative mt-2 h-4 text-xs text-muted-foreground" aria-hidden>
          {labelled.map((i) => (
            <span
              key={i}
              className={`absolute whitespace-nowrap ${i === 0 ? "start-0" : i === points.length - 1 ? "end-0" : "-translate-x-1/2 rtl:translate-x-1/2"}`}
              style={i === 0 || i === points.length - 1 ? undefined : { insetInlineStart: `${((i + 0.5) / points.length) * 100}%` }}
            >
              {when(points[i]!.start)}
            </span>
          ))}
        </div>
      </div>
      )}

      <details className="mt-4 text-sm">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">{s.chart.table}</summary>
        <div className="mt-2 max-h-80 overflow-auto">
          <table className="w-full text-sm tabular-nums" data-chart-table={kind}>
            <thead className="sticky top-0 bg-surface">
              <tr className="border-b border-line text-start">
                <th scope="col" className="py-1.5 pe-4 text-start font-semibold">{s.chart.start}</th>
                <th scope="col" className="py-1.5 pe-4 text-end font-semibold">{s.sent}</th>
                {order.map((key) => (
                  <th key={key} scope="col" className="py-1.5 pe-4 text-end font-semibold">{names[key] ?? key}</th>
                ))}
                {kind === "formalization" && <th scope="col" className="py-1.5 text-end font-semibold">{s.repaired}</th>}
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.start} className="border-b border-line">
                  <th scope="row" className="py-1.5 pe-4 text-start font-normal">{when(p.start, true)}</th>
                  <td className="py-1.5 pe-4 text-end">{number.format(p.sent)}</td>
                  {order.map((key) => (
                    <td key={key} className="py-1.5 pe-4 text-end">{number.format(p.outcomes[key] ?? 0)}</td>
                  ))}
                  {kind === "formalization" && <td className="py-1.5 text-end">{number.format(p.repaired)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
