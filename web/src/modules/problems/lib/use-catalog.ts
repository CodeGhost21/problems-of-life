import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ApiResult, Loaded } from "@/shared/api";
import type { AnswerIntake } from "@/shared/answer-intake";
import {
  catalogKeys,
  creditOf,
  fetchCatalogDetail,
  fetchCatalogList,
  fetchCatalogSite,
  peekCatalog,
  resetCatalogCache,
  splitCatalog,
  type CatalogData,
  type CatalogDetail,
  type CatalogSite,
  type CatalogSummary,
} from "./catalog-api";

/**
 * Runs `load` once per key and keeps what it got (catalog-api.ts), so a page that was visited before
 * draws at once and nothing asks twice. `key` null waits: the state stays loading and nothing is asked.
 * A 503 not_configured is "off", as everywhere (useApiData).
 */
function useCatalogData<T>(key: string | null, load: () => Promise<ApiResult<T>>): [Loaded<T>, () => void] {
  const [round, setRound] = useState(0);
  const [fetched, setFetched] = useState<{ key: string; result: ApiResult<T> } | null>(null);
  const latest = useRef(load);
  useEffect(() => {
    latest.current = load;
  });
  const kept = key === null ? undefined : peekCatalog<T>(key);

  useEffect(() => {
    if (key === null || peekCatalog<T>(key) !== undefined) return;
    let live = true;
    latest.current().then((result) => live && setFetched({ key, result }));
    return () => {
      live = false;
    };
  }, [key, round]);

  const reload = useCallback(() => {
    resetCatalogCache();
    setFetched(null);
    setRound((n) => n + 1);
  }, []);

  let state: Loaded<T> = { kind: "loading" };
  if (kept !== undefined) state = { kind: "ready", data: kept };
  else if (fetched && fetched.key === key) {
    const { result } = fetched;
    if (result.ok) state = { kind: "ready", data: result.data };
    else if (result.error.kind === "not_configured") state = { kind: "off" };
    else state = { kind: "error", error: result.error };
  }
  return [state, reload];
}

/** Every problem: listed, being stated, and the hand-written ones, from GET /api/catalog. */
export function useCatalog(): [Loaded<CatalogData>, () => void] {
  const [items, reload] = useCatalogData<CatalogSummary[]>(catalogKeys.list, fetchCatalogList);
  return [useMemo(() => mapLoaded(items, splitCatalog), [items]), reload];
}

/** One problem in full. Pass null to ask for nothing. A problem that is not there is an error with status 404. */
export function useCatalogDetail(id: string | null): [Loaded<CatalogDetail>, () => void] {
  return useCatalogData<CatalogDetail>(id === null ? null : catalogKeys.detail(id), () => fetchCatalogDetail(id ?? ""));
}

/** The totum release, how answers arrive, the grand bounties and the credit. */
export function useCatalogSite(): [Loaded<CatalogSite>, () => void] {
  return useCatalogData<CatalogSite>(catalogKeys.site, fetchCatalogSite);
}

/** The credit for the problems read in from elsewhere, once the site data is in. */
export function useCredit(): ReturnType<typeof creditOf> | null {
  const [site] = useCatalogSite();
  return useMemo(() => (site.kind === "ready" ? creditOf(site.data.sources) : null), [site]);
}

/** How answers arrive; null while the API has not said. If it cannot, pull requests, the safe default. */
export function useAnswerIntake(): AnswerIntake | null {
  const [site] = useCatalogSite();
  if (site.kind === "loading") return null;
  return site.kind === "ready" ? site.data.intake : "pull-requests";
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
