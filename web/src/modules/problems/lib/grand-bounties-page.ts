import { useMemo } from "react";
import type { Loaded } from "@/shared/api";
import { fieldState, GrandBountiesPageDocument, useQuery } from "@/shared/graphql";
import type { GrandBountiesData } from "../components/GrandBounties";
import type { GrandBounty } from "../types";
import { CATALOG_TTL, splitCatalog, summaryFromGraph } from "./catalog-api";

/** The catalog fields a grand bounty's pieces are looked up by. */
type Item = { id: string; title: string; kind: string; state: string; source: { id: string } | null };

/**
 * The grand bounties with their pieces, from a page query's `catalogSite { grandBounties }` and slim
 * `catalog { items }`.
 */
export function grandBountiesFrom(grandBounties: unknown[] | null, items: Item[] | null): GrandBountiesData {
  const catalog = splitCatalog((items ?? []).map((item) => summaryFromGraph({ ...item, source: item.source && { label: "", license: "", ...item.source } })));
  return { grandBounties: (grandBounties ?? []) as GrandBounty[], catalog };
}

/** The bounties page: the grand bounties and the money on their pieces, in one request. */
export function useGrandBountiesPage(): { state: Loaded<GrandBountiesData>; pools: Map<string, number> | undefined; reload: () => void } {
  const query = useQuery(GrandBountiesPageDocument, {}, { ttl: CATALOG_TTL });
  const state = useMemo((): Loaded<GrandBountiesData> => {
    const site = fieldState(query, (d) => d.catalogSite, "catalogSite");
    if (site.kind !== "ready" || query.state.kind !== "ready") return site.kind === "ready" ? { kind: "loading" } : site;
    return { kind: "ready", data: grandBountiesFrom(site.data.grandBounties, query.state.data.catalog?.items ?? null) };
  }, [query]);
  const pools = useMemo(() => {
    if (query.state.kind === "loading") return undefined;
    const rows = query.state.kind === "ready" ? (query.state.data.rankedProblems?.problems ?? []) : [];
    return new Map(rows.filter((p) => p.bountyCents > 0).map((p) => [p.id, p.bountyCents]));
  }, [query]);
  return { state, pools, reload: query.reload };
}
