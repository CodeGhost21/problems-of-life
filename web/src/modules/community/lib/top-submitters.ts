import { getPublic, useApiData, type Loaded } from "@/shared/api";
import type { CommunityProblemSummary } from "../types";

/** Points for each approved statement (docs/answer-protocol.md, section 9). */
export const POINTS_PER_STATEMENT = 5;

export interface Submitter {
  handle: string;
  problems: number;
  points: number;
}

/** The authors with the most approved problems, from the public list. Pure, so it can be tested. */
export function topSubmitters(problems: readonly Pick<CommunityProblemSummary, "author" | "status">[], limit = 5): Submitter[] {
  const counts = new Map<string, number>();
  for (const p of problems) if (p.status === "approved") counts.set(p.author.handle, (counts.get(p.author.handle) ?? 0) + 1);
  return [...counts]
    .map(([handle, n]) => ({ handle, problems: n, points: n * POINTS_PER_STATEMENT }))
    .sort((a, b) => b.problems - a.problems || a.handle.localeCompare(b.handle))
    .slice(0, limit);
}

export interface Activity {
  submitters: Submitter[];
  recent: CommunityProblemSummary[];
}

/** The newest problems first, whatever their status, a few of them. */
export function recentProblems(problems: readonly CommunityProblemSummary[], limit = 6): CommunityProblemSummary[] {
  return [...problems].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, limit);
}

/** "3 hours ago", in the reader's language, from an ISO time. */
export function ageOf(iso: string, locale: string, now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  const units: [Intl.RelativeTimeFormatUnit, number][] = [["day", 86400], ["hour", 3600], ["minute", 60]];
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  for (const [unit, size] of units) if (seconds >= size) return format.format(-Math.floor(seconds / size), unit);
  return format.format(0, "second");
}

/** One read of the public list, for the board and the recent table together. */
export function useSubmitActivity(): Loaded<Activity> {
  const [state] = useApiData(async () => {
    const result = await getPublic<{ problems: CommunityProblemSummary[] }>("/api/community/problems?limit=500");
    return result.ok ? { ok: true as const, data: { submitters: topSubmitters(result.data.problems), recent: recentProblems(result.data.problems) } } : result;
  }, "activity");
  return state;
}
