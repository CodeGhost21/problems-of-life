import type { StatsBucket } from "../types";

// The range of days the pipeline stats cover, as the page keeps it in its address (?from=&to=&bucket=).
// Dates are UTC days, `YYYY-MM-DD`, both ends included, as GET /api/queue/stats reads them.

export interface StatsRange {
  from: string;
  to: string;
  /** null lets the API pick: day up to 92 days, week up to 366, else month. */
  bucket: StatsBucket | null;
}

export type PresetKey = "7d" | "30d" | "90d" | "1y" | "all";

/** The ready-made ranges, each ending today. "All time" is the longest range the API takes. */
export const rangePresets: readonly { key: PresetKey; days: number }[] = [
  { key: "7d", days: 7 },
  { key: "30d", days: 30 },
  { key: "90d", days: 90 },
  { key: "1y", days: 365 },
  { key: "all", days: 731 },
];

export const defaultPreset: PresetKey = "30d";
/** The longest range the API answers, in days. */
export const maxDays = 731;
/** The longest range the API answers by the day. */
export const maxDayBuckets = 366;

const buckets: readonly StatsBucket[] = ["day", "week", "month"];
const dayMs = 86_400_000;

/** Today as a UTC day. */
export const utcDay = (at: Date): string => at.toISOString().slice(0, 10);

/** A real calendar day in `YYYY-MM-DD`, or null. */
export function parseDay(value: string | null): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const at = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(at.getTime()) || utcDay(at) !== value ? null : value;
}

export const addDays = (day: string, days: number): string => utcDay(new Date(Date.parse(`${day}T00:00:00.000Z`) + days * dayMs));

/** Days in the range, both ends counted. */
export const spanDays = (from: string, to: string): number => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / dayMs) + 1;

/** The preset's range, ending `today`. */
export function presetRange(key: PresetKey, today: string): StatsRange {
  const days = rangePresets.find((p) => p.key === key)?.days ?? 30;
  return { from: addDays(today, -(days - 1)), to: today, bucket: null };
}

/** Which preset a range is, if it is one (whatever its bucket). */
export function matchPreset(range: StatsRange, today: string): PresetKey | null {
  if (range.to !== today) return null;
  return rangePresets.find((p) => spanDays(range.from, range.to) === p.days)?.key ?? null;
}

export type RangeProblem = "badDate" | "backwards" | "tooLong";

/** Why the API would refuse this range, or null when it would take it. */
export function rangeProblem(from: string, to: string): RangeProblem | null {
  if (!parseDay(from) || !parseDay(to)) return "badDate";
  if (from > to) return "backwards";
  if (spanDays(from, to) > maxDays) return "tooLong";
  return null;
}

/** Whether a bucket can be asked for over this range (the API refuses days over more than 366 days). */
export const bucketAllowed = (bucket: StatsBucket, range: Pick<StatsRange, "from" | "to">): boolean =>
  bucket !== "day" || spanDays(range.from, range.to) <= maxDayBuckets;

/**
 * The range in an address's query. Anything missing or wrong falls back the way the API would: `to` is
 * today, `from` 29 days before it; a backwards or too long range is the default one; a bucket the range
 * cannot have is left to the API.
 */
export function rangeFromParams(params: URLSearchParams, today: string): StatsRange {
  const to = parseDay(params.get("to")) ?? today;
  const from = parseDay(params.get("from")) ?? addDays(to, -29);
  const fallback = rangeProblem(from, to) ? presetRange(defaultPreset, today) : { from, to };
  const asked = params.get("bucket");
  const bucket = buckets.includes(asked as StatsBucket) ? (asked as StatsBucket) : null;
  return { ...fallback, bucket: bucket && bucketAllowed(bucket, fallback) ? bucket : null };
}

/** The address's query with this range in it; other keys (such as `lang`) stay as they are. */
export function rangeToParams(range: StatsRange, params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params);
  next.set("from", range.from);
  next.set("to", range.to);
  if (range.bucket) next.set("bucket", range.bucket);
  else next.delete("bucket");
  return next;
}

/** The API's query for this range. */
export function statsQuery(range: StatsRange): string {
  const query = new URLSearchParams({ from: range.from, to: range.to });
  if (range.bucket) query.set("bucket", range.bucket);
  return query.toString();
}
