import { useMemo } from "react";
import { grandBountiesFrom, type GrandBountiesData } from "@/modules/problems";
import { poolsOf, rankedFromGraph, type RankedProblem } from "@/modules/ranking";
import type { Loaded } from "@/shared/api";
import { useGrandBounties, useTopBounties, useTopProblems } from "@/shared/graphql";

// The home page's parts, in the site's own types. Each reads its piece of the one HomePage query
// (shared/graphql/home.ts): however many parts ask, the page makes one request.

const mapLoaded = <A, B>(state: Loaded<A>, map: (data: A) => B): Loaded<B> => (state.kind === "ready" ? { kind: "ready", data: map(state.data) } : state);

/** The grand bounties with their pieces, and the money on each problem (undefined while it loads). */
export function useHomeGrandBounties(): { state: Loaded<GrandBountiesData>; pools: Map<string, number> | undefined } {
  const grand = useGrandBounties();
  const bounty = useTopBounties();
  return useMemo(
    () => ({
      state: mapLoaded(grand, (g) => grandBountiesFrom(g.grandBounties, g.items)),
      pools: bounty.kind === "loading" ? undefined : poolsOf(bounty.kind === "ready" ? bounty.data.map(rankedFromGraph) : []),
    }),
    [grand, bounty],
  );
}

/** The five most-voted problems. */
export function useHomeTop(): Loaded<RankedProblem[]> {
  const top = useTopProblems();
  return useMemo(() => mapLoaded(top, (rows) => rows.map(rankedFromGraph)), [top]);
}

/** The five biggest bounties with money on them. */
export function useHomeFunded(): Loaded<RankedProblem[]> {
  const bounty = useTopBounties();
  return useMemo(() => mapLoaded(bounty, (rows) => rows.map(rankedFromGraph).filter((p) => p.bountyCents > 0).slice(0, 5)), [bounty]);
}
