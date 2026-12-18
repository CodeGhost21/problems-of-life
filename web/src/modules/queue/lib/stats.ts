import { outcomeKeys, type PipelineStats, type StatsBucket, type StatsCounts, type StatsKind, type StatsPerson, type StatsSeriesPoint } from "../types";

// Plain helpers for the pipeline stats (GET /api/queue/stats): what an outcome means, rates, readable
// durations, the people table's columns and order, and the chart's scale.

/** What an outcome means, whatever its kind calls it: the colour and the column it goes in. */
export type Tone = "pass" | "fail" | "invalid" | "waiting";

const tones: Record<string, Tone> = {
  approved: "pass",
  proved: "pass",
  rejected: "fail",
  not_proved: "fail",
  invalid: "invalid",
  error: "invalid",
  waiting: "waiting",
};

export const toneOf = (outcome: string): Tone => tones[outcome] ?? "waiting";

const toneRank: Record<Tone, number> = { pass: 0, fail: 1, invalid: 2, waiting: 3 };

/** A kind's outcomes in the order they stack, from the baseline up: decided ones first, waiting last. */
export const stackOrder = (kind: StatsKind): string[] => [...outcomeKeys[kind]].sort((a, b) => toneRank[toneOf(a)] - toneRank[toneOf(b)]);

/** Tailwind classes per tone, from the outcome tokens (tokens.css). */
export const toneFill: Record<Tone, string> = {
  pass: "bg-outcome-pass",
  fail: "bg-outcome-fail",
  invalid: "bg-outcome-invalid",
  waiting: "bg-outcome-waiting",
};

const count = (counts: StatsCounts, tone: Tone) =>
  Object.entries(counts.outcomes).reduce((sum, [key, n]) => sum + (toneOf(key) === tone ? n : 0), 0);

/** Of those decided (not waiting), the share that passed: approved, or proved. null when none is decided. */
export function passRate(counts: StatsCounts): number | null {
  const decided = counts.sent - count(counts, "waiting");
  return decided > 0 ? count(counts, "pass") / decided : null;
}

/** `part` as a share of `whole`, or null when the whole is nothing. */
export const shareOf = (part: number, whole: number): number | null => (whole > 0 ? part / whole : null);

/** A share as a percentage in the reader's language: "40%", "<1%" for a small non-zero share. */
export function percent(share: number | null, locale: string): string {
  if (share === null) return "–";
  if (share > 0 && share < 0.005) return `<${new Intl.NumberFormat(locale, { style: "percent" }).format(0.01)}`;
  return new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(share);
}

/** How long a decision took, in short words: "45 sec", "12 min", "2 hr", "3 days". */
export function durationWords(seconds: number, locale: string): string {
  const unit = (value: number, name: "second" | "minute" | "hour" | "day", display: "short" | "long") =>
    new Intl.NumberFormat(locale, { style: "unit", unit: name, unitDisplay: display, maximumFractionDigits: value < 10 ? 1 : 0 }).format(value);
  if (seconds < 60) return unit(Math.round(seconds), "second", "short");
  if (seconds < 3600) return unit(Math.round(seconds / 60), "minute", "short");
  if (seconds < 48 * 3600) return unit(Math.round((seconds / 3600) * 10) / 10, "hour", "short");
  return unit(Math.round((seconds / 86400) * 10) / 10, "day", "long");
}

/** The series of one kind, oldest first. */
export const seriesOf = (stats: PipelineStats, kind: StatsKind): StatsSeriesPoint[] => stats.series.filter((p) => p.kind === kind);

/** A round number at or above `peak` for the top of a chart's axis: 1, 2, 5 times a power of ten. */
export function niceCeiling(peak: number): number {
  if (peak <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(peak));
  for (const step of [1, 2, 5, 10]) if (step * power >= peak) return step * power;
  return 10 * power;
}

/** What a bucket's start reads as: "Dec 18" (in English) for a day or a week's Monday, "Dec 2026" for a month. `long` adds the year or the full month. */
export function bucketDate(start: string, bucket: StatsBucket, locale: string, long = false): string {
  const at = new Date(`${start}T00:00:00.000Z`);
  const options: Intl.DateTimeFormatOptions =
    bucket === "month" ? { month: long ? "long" : "short", year: "numeric", timeZone: "UTC" } : { day: "numeric", month: "short", ...(long ? { year: "numeric" } : {}), timeZone: "UTC" };
  return new Intl.DateTimeFormat(locale, options).format(at);
}

// The people table.

export type PeopleKind = StatsKind | "all";
export type PeopleColumn = "handle" | "sent" | "pass" | "fail" | "invalid" | "repaired";
export interface PeopleSort {
  column: PeopleColumn;
  descending: boolean;
}

export interface PersonRow {
  handle: string;
  sent: number;
  pass: number;
  fail: number;
  invalid: number;
  repaired: number;
}

/** One person's numbers for one kind, or summed over all three. */
export function personRow(person: StatsPerson, kind: PeopleKind): PersonRow {
  const mine = person.kinds.filter((k) => kind === "all" || k.kind === kind);
  const sum = (pick: (k: StatsCounts) => number) => mine.reduce((total, k) => total + pick(k), 0);
  return {
    handle: person.handle,
    sent: sum((k) => k.sent),
    pass: sum((k) => count(k, "pass")),
    fail: sum((k) => count(k, "fail")),
    invalid: sum((k) => count(k, "invalid")),
    repaired: sum((k) => k.repaired),
  };
}

/**
 * The rows to show: one kind (or all), people who sent none of it left out, handles matching the
 * search (any part, any case), sorted by the column. Ties go by most sent, then by handle.
 */
export function peopleRows(people: readonly StatsPerson[], kind: PeopleKind, search: string, sort: PeopleSort): PersonRow[] {
  const needle = search.trim().toLowerCase();
  const rows = people.map((p) => personRow(p, kind)).filter((r) => r.sent > 0 && (!needle || r.handle.toLowerCase().includes(needle)));
  const sign = sort.descending ? -1 : 1;
  return rows.sort((a, b) => {
    const primary = sort.column === "handle" ? a.handle.localeCompare(b.handle) : a[sort.column] - b[sort.column];
    if (primary !== 0) return sign * primary;
    return b.sent - a.sent || a.handle.localeCompare(b.handle);
  });
}

/** Clicking a column: a new column sorts from the top (handles from A), the same one flips. */
export function nextSort(current: PeopleSort, column: PeopleColumn): PeopleSort {
  if (current.column === column) return { column, descending: !current.descending };
  return { column, descending: column !== "handle" };
}
