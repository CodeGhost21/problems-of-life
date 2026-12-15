// Every problem the site knows, as rows of one table: the listed ones (problems/), the ones being stated
// (data/clean/), and approved community problems (from the API). The URL is the whole state: filters,
// sort and page can be linked and shared. Pure functions, so the page and the tests share them.
//
// Built for thousands of rows: one pass to filter, one sort, and only one page is ever rendered.

import { efforts, reaches, topics, uses, type Effort, type Problem, type Reach, type Topic, type UpcomingProblem, type Use } from "../types";

/** Where a problem stands. `stated`: it cannot be answered yet (no statement the verifier can check). */
export const rowStatuses = ["open", "proved", "refuted", "stated"] as const;
export type RowStatus = (typeof rowStatuses)[number];

/** Where a row comes from. */
export const sources = ["listed", "stated", "community"] as const;
export type Source = (typeof sources)[number];

/** Whole problems, or only the pieces of a reduction (docs/reductions.md). */
export const shapes = ["all", "whole", "pieces"] as const;
export type Shape = (typeof shapes)[number];

export const catalogSorts = ["hot", "top", "bounty", "answers", "new", "title"] as const;
export type CatalogSort = (typeof catalogSorts)[number];

export const catalogPageSize = 25;

/** Live numbers for a problem, from GET /api/problems/ranked (the ranking module's RankedProblem). */
export interface LiveStats {
  id: string;
  kind: "repo" | "community";
  title: string;
  votes: number;
  bountyCents: number;
  answers: number;
  createdAt: string;
  score: number;
  reach?: string | null;
}

export interface CatalogRow {
  id: string;
  source: Source;
  title: string;
  /** One line under the title. */
  summary: string;
  topic: Topic | null;
  status: RowStatus;
  /** A pipeline test: it checks the checking, it is not research. */
  test: boolean;
  /** Where a problem being stated was listed, e.g. "Condensed matter physics". */
  field: string | null;
  /** What answering it takes, where we have said. Null on everything read off a list. */
  effort: Effort | null;
  /** How many people it would bear on, as a band. Null where we have not judged it. */
  reach: Reach | null;
  /** Whether answering it moves a decision, or only explains. Null where we have not judged it. */
  use: Use | null;
  parent: string | null;
  pieces: { total: number; proved: number };
  votes: number;
  bountyCents: number;
  answers: number;
  createdAt: string | null;
  /** The server's hot score, when the API is reachable. */
  score: number | null;
  /** The position in the built-in order: real open problems first, then the rest as they are listed. */
  order: number;
}

const statusRank: Record<RowStatus, number> = { open: 0, proved: 1, refuted: 2, stated: 3 };

/**
 * One row per problem. Listed problems come first (open before proved, real before pipeline tests),
 * then those being stated in their own order, then community problems the API knows. `live` adds votes,
 * bounties, answers and the hot score where the API has them; without it every count is 0. `counts`, when
 * the API has them, are every problem's votes, the ones being stated too; they win over `live`'s.
 */
export function buildCatalog(
  listed: Problem[],
  stated: UpcomingProblem[],
  live: LiveStats[] | null,
  counts: ReadonlyMap<string, number> | null = null,
): CatalogRow[] {
  const stats = new Map((live ?? []).map((row) => [row.id, row]));
  const listedRows = [...listed]
    .sort(
      (a, b) =>
        Number(a.kind === "pipeline-test") - Number(b.kind === "pipeline-test") ||
        statusRank[a.status] - statusRank[b.status] ||
        a.title.localeCompare(b.title),
    )
    .map((problem): Omit<CatalogRow, "order" | "votes" | "bountyCents" | "answers" | "createdAt" | "score"> => ({
      id: problem.id,
      source: "listed",
      title: problem.title,
      summary: problem.proves,
      topic: problem.topic,
      status: problem.status,
      test: problem.kind === "pipeline-test",
      field: null,
      effort: null,
      reach: null,
      use: null,
      parent: problem.parent,
      pieces: problem.pieces,
    }));
  const seen = new Set(listedRows.map((row) => row.id));
  const statedRows = stated
    .filter((problem) => !seen.has(problem.id))
    .map((problem) => ({
      id: problem.id,
      source: "stated" as const,
      title: problem.title,
      summary: problem.summary === problem.title ? "" : problem.summary,
      topic: problem.topic,
      status: "stated" as const,
      test: false,
      field: problem.field ?? null,
      effort: problem.effort ?? null,
      reach: problem.reach ?? null,
      use: (problem.lever ? "decides" : problem.explanatory ? "explains" : null) as Use | null,
      parent: null,
      pieces: { total: 0, proved: 0 },
    }));
  for (const row of statedRows) seen.add(row.id);
  const communityRows = (live ?? [])
    .filter((row) => row.kind === "community" && !seen.has(row.id))
    .map((row) => ({
      id: row.id,
      source: "community" as const,
      title: row.title,
      summary: "",
      topic: null,
      status: "stated" as const,
      test: false,
      field: null,
      effort: null,
      reach: null,
      use: null,
      parent: null,
      pieces: { total: 0, proved: 0 },
    }));
  return [...listedRows, ...statedRows, ...communityRows].map((row, order) => {
    const s = stats.get(row.id);
    return {
      ...row,
      order,
      reach: s?.reach === undefined ? row.reach : reaches.find((band) => band === s.reach) ?? null,
      votes: counts ? (counts.get(row.id) ?? 0) : (s?.votes ?? 0),
      bountyCents: s?.bountyCents ?? 0,
      answers: s?.answers ?? 0,
      createdAt: s?.createdAt ?? null,
      score: s?.score ?? null,
    };
  });
}

export const any = "all";
/** The default status: everything except what is already proved. Pick "all" to see proved problems too. */
export const unproved = "unproved";
type Or<T extends string> = T | typeof any;

export interface CatalogQuery {
  q: string;
  status: Or<RowStatus> | typeof unproved;
  topic: Or<Topic>;
  source: Or<Source>;
  effort: Or<Effort>;
  reach: Or<Reach>;
  use: Or<Use>;
  shape: Shape;
  sort: CatalogSort;
  /** 1-based. Clamped to the last page when the rows are known. */
  page: number;
}

export const blankCatalogQuery: CatalogQuery = { q: "", status: unproved, topic: any, source: any, effort: any, reach: any, use: any, shape: "all", sort: "hot", page: 1 };

export type RawQuery = Record<string, string | string[] | undefined>;

const first = (raw: RawQuery, key: string): string => {
  const value = raw[key];
  return (Array.isArray(value) ? value[0] : value) ?? "";
};
const oneOf = <T extends string>(value: string, allowed: readonly T[], fallback: T): T =>
  (allowed as readonly string[]).includes(value) ? (value as T) : fallback;

/** Read a query from the URL. Anything unknown falls back to its default, so no URL breaks the page. */
export function parseCatalogQuery(raw: RawQuery): CatalogQuery {
  const page = Number.parseInt(first(raw, "page"), 10);
  return {
    q: first(raw, "q").trim().slice(0, 200),
    status: oneOf<Or<RowStatus> | typeof unproved>(first(raw, "status"), [...rowStatuses, any, unproved], unproved),
    topic: oneOf<Or<Topic>>(first(raw, "topic"), topics, any),
    source: oneOf<Or<Source>>(first(raw, "source"), sources, any),
    effort: oneOf<Or<Effort>>(first(raw, "effort"), efforts, any),
    reach: oneOf<Or<Reach>>(first(raw, "reach"), reaches, any),
    use: oneOf<Or<Use>>(first(raw, "use"), uses, any),
    shape: oneOf(first(raw, "shape"), shapes, "all"),
    sort: oneOf(first(raw, "sort"), catalogSorts, "hot"),
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 100_000) : 1,
  };
}

/** The query as a search string, leaving out every field at its default, so URLs stay short. */
export function toCatalogSearch(query: CatalogQuery): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.status !== unproved) params.set("status", query.status);
  if (query.topic !== any) params.set("topic", query.topic);
  if (query.source !== any) params.set("source", query.source);
  if (query.effort !== any) params.set("effort", query.effort);
  if (query.reach !== any) params.set("reach", query.reach);
  if (query.use !== any) params.set("use", query.use);
  if (query.shape !== "all") params.set("shape", query.shape);
  if (query.sort !== "hot") params.set("sort", query.sort);
  if (query.page > 1) params.set("page", String(query.page));
  const search = params.toString();
  return search ? `?${search}` : "";
}

/** True when the reader has narrowed the list. Sorting and paging are not narrowing. */
export const isCatalogNarrowed = (query: CatalogQuery): boolean =>
  query.q !== "" ||
  query.status !== unproved ||
  query.topic !== any ||
  query.source !== any ||
  query.effort !== any ||
  query.reach !== any ||
  query.use !== any ||
  query.shape !== "all";

/** Lower case, accents removed, so "Erdos" finds "Erdős" and "ESCAPE" finds "escape". */
export const fold = (text: string): string => text.normalize("NFKD").replace(/\p{Diacritic}/gu, "").toLowerCase();

type Field = "status" | "topic" | "source" | "effort" | "reach" | "use" | "shape";

function matcher(query: CatalogQuery, except?: Field) {
  const words = fold(query.q).split(/\s+/).filter(Boolean);
  return (row: CatalogRow): boolean => {
    if (words.length) {
      const text = fold(`${row.id}\n${row.title}\n${row.summary}\n${row.field ?? ""}`);
      if (!words.every((word) => text.includes(word))) return false;
    }
    if (except !== "status") {
      if (query.status === unproved) {
        if (row.status === "proved") return false;
      } else if (query.status !== any && row.status !== query.status) return false;
    }
    if (except !== "topic" && query.topic !== any && row.topic !== query.topic) return false;
    if (except !== "source" && query.source !== any && row.source !== query.source) return false;
    // A row we have not judged is not a match for a chosen band: it is unknown, not "every band".
    if (except !== "effort" && query.effort !== any && row.effort !== query.effort) return false;
    if (except !== "reach" && query.reach !== any && row.reach !== query.reach) return false;
    if (except !== "use" && query.use !== any && row.use !== query.use) return false;
    if (except !== "shape" && query.shape === "whole" && row.parent) return false;
    if (except !== "shape" && query.shape === "pieces" && !row.parent) return false;
    return true;
  };
}

const newest = (row: CatalogRow): number => (row.createdAt ? Date.parse(row.createdAt) || 0 : 0);

/** Each sort falls back to the built-in order, so ties never depend on how the data was read. */
const compare: Record<Exclude<CatalogSort, "hot">, (a: CatalogRow, b: CatalogRow) => number> = {
  top: (a, b) => b.votes - a.votes || a.order - b.order,
  bounty: (a, b) => b.bountyCents - a.bountyCents || a.order - b.order,
  answers: (a, b) => b.answers - a.answers || a.order - b.order,
  new: (a, b) => newest(b) - newest(a) || a.order - b.order,
  title: (a, b) => a.title.localeCompare(b.title) || a.order - b.order,
};

// Hot puts problems with checkable statements first, then follows the server's score and tie breaks.
function sorter(sort: CatalogSort) {
  if (sort !== "hot") return compare[sort];
  return (a: CatalogRow, b: CatalogRow) => {
    const tier = Number(b.source === "listed" && !b.test) - Number(a.source === "listed" && !a.test);
    if (tier) return tier;
    if (a.score === null && b.score === null) return a.order - b.order;
    if (a.score === null) return 1;
    if (b.score === null) return -1;
    return b.score - a.score || newest(b) - newest(a) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  };
}

export interface CatalogPage {
  rows: CatalogRow[];
  /** How many rows match, over every page. */
  total: number;
  /** The page shown, 1-based, after clamping. */
  page: number;
  pages: number;
  /** 1-based positions of the first and last row shown, 0 when nothing matches. */
  from: number;
  to: number;
}

/** Filter, sort and cut out one page. */
export function selectCatalog(rows: CatalogRow[], query: CatalogQuery, size = catalogPageSize): CatalogPage {
  const matched = rows.filter(matcher(query)).sort(sorter(query.sort));
  const pages = Math.max(1, Math.ceil(matched.length / size));
  const page = Math.min(query.page, pages);
  const start = (page - 1) * size;
  const shown = matched.slice(start, start + size);
  return { rows: shown, total: matched.length, page, pages, from: shown.length ? start + 1 : 0, to: start + shown.length };
}

export interface CatalogChoice<T extends string> {
  value: Or<T>;
  count: number;
}

export interface CatalogFacets {
  status: { value: Or<RowStatus> | typeof unproved; count: number }[];
  topic: CatalogChoice<Topic>[];
  source: CatalogChoice<Source>[];
  effort: CatalogChoice<Effort>[];
  reach: CatalogChoice<Reach>[];
  use: CatalogChoice<Use>[];
  shape: { value: Shape; count: number }[];
}

/**
 * The choices for each filter, with how many rows each would leave. A field's own filter is lifted
 * while counting it, so the numbers say what picking a choice would show. Values no row has are left out.
 */
export function catalogFacets(rows: CatalogRow[], query: CatalogQuery): CatalogFacets {
  const count = <T extends string>(field: Field, values: readonly T[], of: (row: CatalogRow) => T | null) => {
    const pool = rows.filter(matcher(query, field));
    const present = new Set(rows.map(of));
    return [
      { value: any as Or<T>, count: pool.length },
      ...values.filter((value) => present.has(value)).map((value) => ({ value: value as Or<T>, count: pool.filter((row) => of(row) === value).length })),
    ];
  };
  const shapePool = rows.filter(matcher(query, "shape"));
  const statusPool = rows.filter(matcher(query, "status"));
  return {
    status: [
      { value: unproved, count: statusPool.filter((row) => row.status !== "proved").length },
      ...count("status", rowStatuses, (row) => row.status),
    ],
    topic: count("topic", topics, (row) => row.topic),
    source: count("source", sources, (row) => row.source),
    effort: count("effort", efforts, (row) => row.effort),
    reach: count("reach", reaches, (row) => row.reach),
    use: count("use", uses, (row) => row.use),
    shape: [
      { value: "all", count: shapePool.length },
      { value: "whole", count: shapePool.filter((row) => !row.parent).length },
      { value: "pieces", count: shapePool.filter((row) => row.parent).length },
    ],
  };
}

/**
 * The page numbers to offer around the current one: always the first and the last, the current one
 * with one on each side, and `null` where a run is left out. 1 … 4 5 6 … 20.
 */
export function pageWindow(page: number, pages: number): (number | null)[] {
  const keep = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  const sorted = [...keep].sort((a, b) => a - b);
  const out: (number | null)[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push(n - sorted[i - 1] === 2 ? n - 1 : null);
    out.push(n);
  });
  return out;
}
