import type { AchievementId } from "@/modules/profile";
import { getPublic, type ApiResult } from "@/shared/api";

/** GET /api/highlights: what has been won, counted by the server. */
export interface Highlights {
  totals: { people: number; firstProofs: number; proved: number; prizes: number; prizeCents: number; awards: number };
  firstProofs: { handle: string; problem: string; title: string; at: string; parent: string | null }[];
  prizes: { handle: string; problem: string; title: string; amountCents: number; at: string }[];
  awards: { id: AchievementId; kind: "badge" | "trophy"; holders: number; top: { handle: string; tier: number }[] }[];
  updatedAt: string;
}

export const fetchHighlights = (): Promise<ApiResult<Highlights>> => getPublic<Highlights>("/api/highlights");

// Proof awards are stored in hundredths of a point and rounded after boosting.
export function boosted(base: number, boost: number): number {
  return Math.round(Math.round(base * 100) * boost) / 100;
}
