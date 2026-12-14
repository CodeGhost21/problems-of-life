import { getPublic, type ApiResult } from "@/shared/api";
import type { RankedProblem, RankSort } from "../types";

/**
 * One order of the ranking: the first 50, or up to 200 (the server's cap). Public; the server recomputes
 * it at most once a minute.
 */
export function fetchRanked(sort: RankSort, limit = 50): Promise<ApiResult<{ problems: RankedProblem[] }>> {
  return getPublic<{ problems: RankedProblem[] }>(`/api/problems/ranked?sort=${sort}&limit=${Math.min(Math.max(limit, 1), 200)}`);
}
