import { useMemo } from "react";
import { useApiData } from "@/shared/api";
import { fetchRanked } from "./ranked-api";

/**
 * The money on each problem, by id, from the ranked API (the 200 largest bounties). Undefined while it
 * loads; an empty map when the API is off or failed, so callers can say "no money yet" either way.
 */
export function usePools(): Map<string, number> | undefined {
  const [state] = useApiData(() => fetchRanked("bounty", 200), "pools");
  return useMemo(() => {
    if (state.kind === "loading") return undefined;
    if (state.kind !== "ready") return new Map();
    return new Map(state.data.problems.filter((p) => p.bountyCents > 0).map((p) => [p.id, p.bountyCents]));
  }, [state]);
}
