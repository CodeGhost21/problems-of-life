import type { AchievementId } from "@/modules/profile";
import type { LeaderboardPageQuery } from "@/shared/graphql";

/** GET /api/highlights (GraphQL `highlights`): what has been won, counted by the server. */
export interface Highlights {
  totals: { people: number; firstProofs: number; proved: number; prizes: number; prizeCents: number; awards: number };
  firstProofs: { handle: string; problem: string; title: string; at: string; parent: string | null }[];
  prizes: { handle: string; problem: string; title: string; amountCents: number; at: string }[];
  awards: { id: AchievementId; kind: "badge" | "trophy"; holders: number; top: { handle: string; tier: number }[] }[];
  updatedAt: string;
}

/** The highlights from the leaderboard page's query, with every missing list as []. */
export function highlightsFromGraph(h: NonNullable<LeaderboardPageQuery["highlights"]>): Highlights {
  return {
    totals: h.totals,
    firstProofs: h.firstProofs ?? [],
    prizes: h.prizes ?? [],
    awards: (h.awards ?? []).map((a) => ({ id: a.id as AchievementId, kind: a.kind === "trophy" ? "trophy" : "badge", holders: a.holders, top: a.top ?? [] })),
    updatedAt: h.updatedAt,
  };
}

// Proof awards are stored in hundredths of a point and rounded after boosting.
export function boosted(base: number, boost: number): number {
  return Math.round(Math.round(base * 100) * boost) / 100;
}
