// The ranked problem list (docs/plans/growth.md in pol-golang-backend, section 2): repo problems and
// approved community problems in one list, ordered by the server.

export const rankSorts = ["hot", "top", "new", "bounty"] as const;
export type RankSort = (typeof rankSorts)[number];

export interface RankedProblem {
  id: string;
  kind: "repo" | "community";
  title: string;
  votes: number;
  bountyCents: number;
  answers: number;
  createdAt: string;
  score: number;
}
