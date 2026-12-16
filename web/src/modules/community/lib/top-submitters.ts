import { SubmitActivityDocument, useQuery } from "@/shared/graphql";

/** The time ranges a mini board offers. It opens on the first. */
export const boardWindows = ["24h", "7d", "all"] as const;
export type BoardWindow = (typeof boardWindows)[number];
export const defaultBoardWindow: BoardWindow = "24h";

/** Points for each approved statement (docs/answer-protocol.md, section 9). */
export const POINTS_PER_STATEMENT = 1;

export interface Submitter {
  handle: string;
  problems: number;
  points: number;
}

/** "3 hours ago", in the reader's language, from an ISO time. */
export function ageOf(iso: string, locale: string, now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  const units: [Intl.RelativeTimeFormatUnit, number][] = [["day", 86400], ["hour", 3600], ["minute", 60]];
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  for (const [unit, size] of units) if (seconds >= size) return format.format(-Math.floor(seconds / size), unit);
  return format.format(0, "second");
}

/** Read the all-time ranking and the newest approved proposals together. */
export function useSubmitActivity() {
  return useQuery(SubmitActivityDocument, {}, { ttl: "max-age" }).state;
}

const windowMs: Record<Exclude<BoardWindow, "all">, number> = { "24h": 86_400_000, "7d": 7 * 86_400_000 };

/**
 * The authors with the most approved statements sent in the last `window`, from the public list. The API
 * ranks submitters over all time only, so a shorter range is counted here, by the day the statement was
 * sent. Pure, so it can be tested.
 */
export function submittersIn(problems: readonly { author: { handle: string }; status: string; createdAt: string }[], window: Exclude<BoardWindow, "all">, now = Date.now(), limit = 5): Submitter[] {
  const counts = new Map<string, number>();
  for (const p of problems) {
    if (p.status !== "approved" || now - Date.parse(p.createdAt) > windowMs[window]) continue;
    counts.set(p.author.handle, (counts.get(p.author.handle) ?? 0) + 1);
  }
  return [...counts]
    .map(([handle, n]) => ({ handle, problems: n, points: n * POINTS_PER_STATEMENT }))
    .sort((a, b) => b.problems - a.problems || a.handle.localeCompare(b.handle))
    .slice(0, limit);
}
