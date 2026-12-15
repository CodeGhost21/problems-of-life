import type { ApiResult } from "@/shared/api";
import { graphql, RankedProblemsDocument } from "@/shared/graphql";
import type { RankedProblem, RankSort } from "../types";

/** The most rows the server gives in one page of the ranking. */
export const MAX_RANKED_PAGE = 1000;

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

/**
 * Every row of one order of the ranking. The problems page needs them all: when it read only the first
 * 200 of 373, the rows past the 200th showed no answers. `first` is the first page when a page's own
 * query already holds it; the rest is asked for a page at a time (GraphQL RankedProblems) until `total`.
 * A row is kept once, by id, in case the list was recomputed between two pages. A page that fails fails
 * the whole read.
 */
export async function fetchAllRanked(sort: RankSort, first?: GraphRankedPage): Promise<ApiResult<{ problems: RankedProblem[] }>> {
  const problems: RankedProblem[] = [];
  const seen = new Set<string>();
  let page = first;
  for (let offset = 0; ; ) {
    if (!page) {
      const result = await graphql.request(RankedProblemsDocument, { sort, limit: MAX_RANKED_PAGE, offset });
      if (!result.ok) return result;
      if (!result.data.rankedProblems) return { ok: false, error: result.errors[0]?.error ?? { kind: "network" } };
      page = result.data.rankedProblems;
    }
    const rows = page.problems ?? [];
    for (const row of rows) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      problems.push(rankedFromGraph(row));
    }
    offset += rows.length;
    const { total } = page;
    page = undefined;
    if (typeof total !== "number" || !rows.length || offset >= total) return { ok: true, data: { problems } };
  }
}
