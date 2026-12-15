import { useEffect, useMemo, useState } from "react";
import { fetchAllRanked, rankedFromGraph, type RankedProblem } from "@/modules/ranking";
import type { Loaded } from "@/shared/api";
import { AnswerIntakeDocument, CatalogListDocument, CatalogSiteDocument, graphql, ProblemsPageDocument, useQuery, VoteCountsDocument } from "@/shared/graphql";
import { CATALOG_TTL, creditOf } from "./catalog-api";

/**
 * The problems page in one request (graphql/problems-page.graphql). The table's own parts ask for the
 * catalog, the site data and the vote counts; this primes each of them with its part of the page's
 * answer, so they ask nothing. The ranking comes back here: every row of it, in case there are more than
 * the first page holds. Search, opened later, finds the catalog and the site data already kept.
 */
export function useProblemsPage(): {
  /** False until the page's answer is in (or failed): the table waits, so its parts find their answers kept. */
  settled: boolean;
  credit: ReturnType<typeof creditOf> | null;
  ranked: Loaded<{ problems: RankedProblem[] }>;
  reload: () => void;
} {
  const query = useQuery(ProblemsPageDocument, {}, { ttl: CATALOG_TTL });
  const data = query.state.kind === "ready" ? query.state.data : null;

  useMemo(() => {
    if (!data) return;
    if (data.catalog) graphql.prime(CatalogListDocument, {}, { catalog: data.catalog, catalogSite: data.catalogSite && { totumVersion: data.catalogSite.totumVersion, intake: data.catalogSite.intake } }, [], CATALOG_TTL);
    if (data.catalogSite) {
      graphql.prime(CatalogSiteDocument, {}, { catalogSite: data.catalogSite }, [], CATALOG_TTL);
      graphql.prime(AnswerIntakeDocument, {}, { catalogSite: { totumVersion: data.catalogSite.totumVersion, intake: data.catalogSite.intake } }, [], CATALOG_TTL);
    }
    if (data.voteCounts) graphql.prime(VoteCountsDocument, { target: "problem" }, { voteCounts: data.voteCounts });
  }, [data]);

  // The first page is in the page's answer; any more are asked for here.
  const first = data?.rankedProblems ?? null;
  const complete = !!first && (first.problems ?? []).length >= first.total;
  const [rest, setRest] = useState<{ first: typeof first; state: Loaded<{ problems: RankedProblem[] }> } | null>(null);
  useEffect(() => {
    if (!first || complete) return;
    let live = true;
    fetchAllRanked("hot", first).then((result) => {
      if (!live) return;
      setRest({ first, state: result.ok ? { kind: "ready", data: result.data } : result.error.kind === "not_configured" ? { kind: "off" } : { kind: "error", error: result.error } });
    });
    return () => void (live = false);
  }, [first, complete]);

  const ranked = useMemo((): Loaded<{ problems: RankedProblem[] }> => {
    if (query.state.kind !== "ready") return query.state;
    if (!first) return { kind: "off" };
    if (complete) return { kind: "ready", data: { problems: (first.problems ?? []).map(rankedFromGraph) } };
    return rest?.first === first ? rest.state : { kind: "loading" };
  }, [query.state, first, complete, rest]);
  const credit = useMemo(() => (data?.catalogSite ? creditOf(data.catalogSite.sources ?? []) : null), [data]);
  return { settled: query.state.kind !== "loading", credit, ranked, reload: query.reload };
}
