import { getPublic, type ApiResult } from "@/shared/api";
import { siteUrl } from "@/shared/site";
import { achievementIds, type Achievement, type AchievementId, type Profile } from "../types";

export function fetchProfile(handle: string): Promise<ApiResult<Profile>> {
  return getPublic<Profile>(`/api/users/${encodeURIComponent(handle)}`);
}

const numerals = ["", "I", "II", "III", "IV", "V", "VI"];
/** Tier 2 → "II". */
export const roman = (tier: number): string => numerals[tier] ?? String(tier);

/**
 * The achievements in the order the site shows them: earned first (trophies before badges), then the
 * ones closest to being earned. Ids the site does not know are dropped, so a newer server breaks nothing.
 */
export function orderAchievements(list: Achievement[]): Achievement[] {
  const known = list.filter((a) => (achievementIds as readonly string[]).includes(a.id));
  const closeness = (a: Achievement) => (a.next ? a.have / a.next : 1);
  return known.slice().sort((a, b) => {
    if ((a.tier > 0) !== (b.tier > 0)) return a.tier > 0 ? -1 : 1;
    if (a.tier > 0 && a.kind !== b.kind) return a.kind === "trophy" ? -1 : 1;
    if (a.tier > 0) return b.tier / b.tiers.length - a.tier / a.tiers.length || achievementIds.indexOf(a.id) - achievementIds.indexOf(b.id);
    return closeness(b) - closeness(a) || achievementIds.indexOf(a.id) - achievementIds.indexOf(b.id);
  });
}

/** The page X fetches for the share picture; people who click it land on the profile. */
export function shareUrl(handle: string, achievement?: AchievementId): string {
  const base = `${siteUrl}/share/u/${encodeURIComponent(handle)}`;
  return achievement ? `${base}?a=${achievement}` : base;
}

/** X's compose page with the text and link filled in. */
export function xIntent(text: string, url: string): string {
  return `https://x.com/intent/post?${new URLSearchParams({ text, url }).toString()}`;
}

/** How far toward the next tier, 0 to 1: `have` out of `next`, as the text beside the bar says. */
export function progressOf(a: Achievement): number {
  if (a.next === null) return 1;
  return Math.min(Math.max(a.have / Math.max(a.next, 1), 0), 1);
}
