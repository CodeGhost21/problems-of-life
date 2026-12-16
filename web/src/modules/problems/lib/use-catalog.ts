import { useEffect, useMemo } from "react";
import type { Loaded } from "@/shared/api";
import type { AnswerIntake } from "@/shared/answer-intake";
import { AnswerIntakeDocument, CatalogListDocument, CatalogSiteDocument, fieldState, graphql, useQuery } from "@/shared/graphql";
import { CATALOG_TTL, creditOf, siteFromGraph, splitCatalog, summaryFromGraph, type CatalogData, type CatalogSite } from "./catalog-api";

// The catalog for components, through the GraphQL client (shared/graphql): one request per question,
// shared by every component that asks it, kept for CATALOG_TTL. A 503 not_configured is "off".
//
// The list is one page of up to 1000 (the server's cap; there are about 400). Past that, page here as
// fetchCatalogList does.

/** Every problem: listed, being stated, and the hand-written ones. */
export function useCatalog(): [Loaded<CatalogData>, () => void] {
  const query = useQuery(CatalogListDocument, {}, { ttl: CATALOG_TTL });
  const state = useMemo(() => fieldState(query, (d) => d.catalog, "catalog"), [query]);
  // How answers arrive came with the list: useAnswerIntake asks nothing more.
  useEffect(() => {
    const site = query.state.kind === "ready" ? query.state.data.catalogSite : null;
    if (site) graphql.prime(AnswerIntakeDocument, {}, { catalogSite: site }, [], CATALOG_TTL);
  }, [query.state]);
  return [useMemo(() => mapLoaded(state, (c) => splitCatalog((c.items ?? []).map(summaryFromGraph))), [state]), query.reload];
}

/** Every problem, with how answers arrive, in the same request. */
export function useCatalogWithIntake(): [Loaded<{ catalog: CatalogData; intake: AnswerIntake }>, () => void] {
  const [catalog, reload] = useCatalog();
  const { state } = useQuery(CatalogListDocument, {}, { ttl: CATALOG_TTL });
  const site = state.kind === "ready" ? state.data.catalogSite : null;
  const out = useMemo(
    () => mapLoaded(catalog, (data) => ({ catalog: data, intake: (site?.intake ?? "pol") as AnswerIntake })),
    [catalog, site],
  );
  return [out, reload];
}

/** The totum release, how answers arrive, the grand bounties and the credit. */
export function useCatalogSite(): [Loaded<CatalogSite>, () => void] {
  const query = useQuery(CatalogSiteDocument, {}, { ttl: CATALOG_TTL });
  const state = useMemo(() => mapLoaded(fieldState(query, (d) => d.catalogSite, "catalogSite"), siteFromGraph), [query]);
  // The small question most pages ask (useAnswerIntake) is answered by this one too.
  useEffect(() => {
    if (state.kind === "ready") graphql.prime(AnswerIntakeDocument, {}, { catalogSite: { totumVersion: state.data.totumVersion, intake: state.data.intake } }, [], CATALOG_TTL);
  }, [state]);
  return [state, query.reload];
}

/** The credit for the problems read in from elsewhere, once the site data is in. */
export function useCredit(): ReturnType<typeof creditOf> | null {
  const [site] = useCatalogSite();
  return useMemo(() => (site.kind === "ready" ? creditOf(site.data.sources) : null), [site]);
}

/**
 * How answers arrive; null while the API has not said. If it cannot, pol, the only way in. A
 * page whose own query holds it primes AnswerIntakeDocument, so this asks nothing there.
 */
export function useAnswerIntake(): AnswerIntake | null {
  const { state } = useQuery(AnswerIntakeDocument, {}, { ttl: CATALOG_TTL });
  if (state.kind === "loading") return null;
  return state.kind === "ready" && state.data.catalogSite ? (state.data.catalogSite.intake as AnswerIntake) : "pol";
}

/** The totum release the judges pin ("0.4.0"), or null until the catalog's site facts load. */
export function useTotumVersion(): string | null {
  const { state } = useQuery(AnswerIntakeDocument, {}, { ttl: CATALOG_TTL });
  return state.kind === "ready" ? (state.data.catalogSite?.totumVersion ?? null) : null;
}

function mapLoaded<A, B>(state: Loaded<A>, map: (data: A) => B): Loaded<B> {
  return state.kind === "ready" ? { kind: "ready", data: map(state.data) } : state;
}

/** Two loads as one: ready when both are, otherwise whichever is still waiting or has failed first. */
export function combineLoaded<A, B>(a: Loaded<A>, b: Loaded<B>): Loaded<[A, B]> {
  if (a.kind !== "ready") return a;
  if (b.kind !== "ready") return b;
  return { kind: "ready", data: [a.data, b.data] };
}

export { mapLoaded };
