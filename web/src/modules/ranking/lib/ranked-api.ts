import { getPublic, type ApiResult } from "@/shared/api";
import type { RankedProblem, RankSort } from "../types";

/** The most rows the server gives in one page of the ranking. */
const MAX_PAGE = 1000;

/** One page of the ranking. `total` and `offset` are missing on a server older than paging. */
interface RankedPage {
  problems: RankedProblem[];
  total?: number;
  offset?: number;
}

/**
 * One order of the ranking: the first 50, or up to 1000 (the server's cap). Public; the server recomputes
 * it at most once a minute.
 */
export function fetchRanked(sort: RankSort, limit = 50): Promise<ApiResult<{ problems: RankedProblem[] }>> {
  return getPublic<{ problems: RankedProblem[] }>(`/api/problems/ranked?sort=${sort}&limit=${Math.min(Math.max(limit, 1), MAX_PAGE)}`);
}

/**
 * Every row of one order of the ranking, a page at a time until `total`. The problems page needs them all:
 * when it read only the first 200 of 373, the rows past the 200th showed no answers. A server older than
 * paging sends no `total`, so its one page is all there is. A row is kept once, by id, in case the list
 * was recomputed between two pages. A page that fails fails the whole read.
 */
export async function fetchAllRanked(sort: RankSort): Promise<ApiResult<{ problems: RankedProblem[] }>> {
  const problems: RankedProblem[] = [];
  const seen = new Set<string>();
  for (let offset = 0; ; ) {
    const page = await getPublic<RankedPage>(`/api/problems/ranked?sort=${sort}&limit=${MAX_PAGE}&offset=${offset}`);
    if (!page.ok) return page;
    for (const row of page.data.problems) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      problems.push(row);
    }
    offset += page.data.problems.length;
    const { total } = page.data;
    if (typeof total !== "number" || !page.data.problems.length || offset >= total) return { ok: true, data: { problems } };
  }
}
