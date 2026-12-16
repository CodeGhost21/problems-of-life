import type { RankedProblem } from "../types";

/** A ranked row as GraphQL gives it; a page's own query may ask for fewer fields. */
export type GraphRanked = Partial<Omit<RankedProblem, "kind">> & { id: string; kind: string; title: string };

/** One page of the ranking, from any query that asked rankedProblems. */
export interface GraphRankedPage {
  total?: number;
  offset?: number;
  problems: GraphRanked[] | null;
}

export function rankedFromGraph(row: GraphRanked): RankedProblem {
  return {
    id: row.id,
    kind: row.kind as RankedProblem["kind"],
    title: row.title,
    votes: row.votes ?? 0,
    bountyCents: row.bountyCents ?? 0,
    answers: row.answers ?? 0,
    createdAt: row.createdAt ?? "",
    score: row.score ?? 0,
    reach: row.reach,
  };
}

/** The money on each problem, by id, from the ranking by bounty. Only problems with money. */
export function poolsOf(rows: readonly Pick<RankedProblem, "id" | "bountyCents">[]): Map<string, number> {
  return new Map(rows.filter((p) => p.bountyCents > 0).map((p) => [p.id, p.bountyCents]));
}
