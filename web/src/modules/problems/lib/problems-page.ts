import { useMemo, useState } from "react";
import type { Loaded } from "@/shared/api";
import { AnswerIntakeDocument, CatalogSiteDocument, fieldState, graphql, ProblemsPageDocument, useQuery, VoteCountsDocument, type ProblemsPageQuery } from "@/shared/graphql";
import type { CatalogFacets, CatalogQuery, CatalogRow } from "./catalog";
import { CATALOG_TTL, creditOf } from "./catalog-api";

/** One page of the problems table, as the server cut it out (GraphQL problemTable). */
export interface TablePage {
  rows: CatalogRow[];
  /** How many rows match, over every page. */
  total: number;
  /** The page shown, 1-based, after clamping. */
  page: number;
  pages: number;
  /** 1-based places of the first and last row shown, 0 when nothing matches. */
  from: number;
  to: number;
  facets: CatalogFacets;
  /** A parent's title, by id, for "Piece of …". */
  parentTitles: ReadonlyMap<string, string>;
}

type GraphTable = NonNullable<ProblemsPageQuery["problemTable"]>;

export function tableFromGraph(t: GraphTable): TablePage {
  const parentTitles = new Map<string, string>();
  const rows = (t.rows ?? []).map((r, order): CatalogRow => {
    if (r.parent && r.parentTitle) parentTitles.set(r.parent, r.parentTitle);
    return {
      id: r.id,
      source: r.source as CatalogRow["source"],
      title: r.title,
      summary: r.summary,
      topic: (r.topic ?? null) as CatalogRow["topic"],
      status: r.status as CatalogRow["status"],
      test: r.test,
      field: r.field ?? null,
      effort: (r.effort ?? null) as CatalogRow["effort"],
      reach: (r.reach ?? null) as CatalogRow["reach"],
      use: (r.use ?? null) as CatalogRow["use"],
      parent: r.parent ?? null,
      pieces: r.pieces,
      votes: r.votes,
      bountyCents: r.bountyCents,
      answers: r.answers,
      createdAt: r.createdAt ?? null,
      score: r.score ?? null,
      order,
    };
  });
  const list = <T,>(choices: { value: string; count: number }[] | null | undefined) => (choices ?? []) as T;
  const f = t.facets;
  return {
    rows,
    total: t.total,
    page: t.page,
    pages: t.pages,
    from: t.from,
    to: t.to,
    parentTitles,
    facets: {
      status: list(f.status),
      topic: list(f.topic),
      stage: list(f.stage),
      effort: list(f.effort),
      reach: list(f.reach),
      use: list(f.use),
      shape: list(f.shape),
    },
  };
}

/**
 * The problems page in one request (graphql/problems-page.graphql): one page of the table for the URL's
 * query, the credit and the vote counts. The server filters, sorts and counts; a new filter or page is
 * one more request. While it is on its way the last page stays up (`updating`), so the table does not
 * blink back to placeholders. This primes the site data, how answers arrive and the vote counts, so the
 * page's parts ask nothing.
 */
export function useProblemsPage(query: CatalogQuery): {
  table: Loaded<TablePage>;
  /** A newer query is on its way; `table` is the last one's answer. */
  updating: boolean;
  credit: ReturnType<typeof creditOf> | null;
  reload: () => void;
} {
  const variables = useMemo(
    () => ({ q: query.q, status: query.status, topic: query.topic, stage: query.stage, effort: query.effort, reach: query.reach, use: query.use, shape: query.shape, sort: query.sort, page: query.page }),
    [query.q, query.status, query.topic, query.stage, query.effort, query.reach, query.use, query.shape, query.sort, query.page],
  );
  const result = useQuery(ProblemsPageDocument, variables, { ttl: CATALOG_TTL });
  const data = result.state.kind === "ready" ? result.state.data : null;

  useMemo(() => {
    if (!data) return;
    if (data.catalogSite) {
      graphql.prime(CatalogSiteDocument, {}, { catalogSite: data.catalogSite }, [], CATALOG_TTL);
      graphql.prime(AnswerIntakeDocument, {}, { catalogSite: { totumVersion: data.catalogSite.totumVersion, intake: data.catalogSite.intake } }, [], CATALOG_TTL);
    }
    if (data.voteCounts) graphql.prime(VoteCountsDocument, { target: "problem" }, { voteCounts: data.voteCounts });
  }, [data]);

  const current = useMemo((): Loaded<TablePage> => {
    const state = fieldState(result, (d) => d.problemTable, "problemTable");
    return state.kind === "ready" ? { kind: "ready", data: tableFromGraph(state.data) } : state;
  }, [result]);
  // The last page shown, kept while the next one loads.
  const [last, setLast] = useState<TablePage | null>(null);
  if (current.kind === "ready" && last !== current.data) setLast(current.data);
  const updating = current.kind === "loading" && last !== null;
  const table: Loaded<TablePage> = updating && last ? { kind: "ready", data: last } : current;

  const credit = useMemo(() => (data?.catalogSite ? creditOf(data.catalogSite.sources ?? []) : null), [data]);
  return { table, updating, credit, reload: result.reload };
}
