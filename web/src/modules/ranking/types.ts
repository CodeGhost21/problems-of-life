// The ranked problem list: listed problems and
// approved proposed problems in one list, ordered by the server.

export const rankSorts = ["hot", "top", "new", "bounty"] as const;
export type RankSort = (typeof rankSorts)[number];

export interface RankedProblem {
  id: string;
  kind: "listed" | "proposed";
  title: string;
  votes: number;
  bountyCents: number;
  answers: number;
  createdAt: string;
  score: number;
  reach?: string | null;
}
