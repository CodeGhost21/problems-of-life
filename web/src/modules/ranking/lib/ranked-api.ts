import { getPublic, type ApiResult } from "@/shared/api";
import { rankSorts, type RankedProblem, type RankSort } from "../types";

/** One order of the ranking, the first 50. Public; the server recomputes it at most once a minute. */
export function fetchRanked(sort: RankSort): Promise<ApiResult<{ problems: RankedProblem[] }>> {
  return getPublic<{ problems: RankedProblem[] }>(`/api/problems/ranked?sort=${sort}&limit=50`);
}

/** ?rank= from the URL; anything unknown is "hot". */
export function parseRankSort(value: string | null): RankSort {
  return (rankSorts as readonly string[]).includes(value ?? "") ? (value as RankSort) : "hot";
}
