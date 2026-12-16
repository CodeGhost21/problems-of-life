// Every problem the site knows, as rows of one table: the listed ones, the ones being stated, and
// approved proposed problems. The URL is the whole state: filters, sort and page can be linked and
// shared. The server filters, sorts, counts and pages (proposals.Table, GraphQL problemTable, since
// 2026-12-16); this file reads and writes the URL and holds the row's shape.
//
// The reader filters by pipeline stage: Solve shows the formalized problems, the ones a totum program
// can check an answer against. What is still being formalized waits at /formalize, and is shown here
// only when `?stage=formalizing` or `?stage=all` asks for it.

import { efforts, reaches, topics, uses, type Effort, type Problem, type Reach, type Topic, type UpcomingProblem, type Use } from "../types";

/** Where a problem stands. `stated`: it cannot be answered yet (no statement the verifier can check). */
export const rowStatuses = ["open", "proved", "refuted", "stated"] as const;
export type RowStatus = (typeof rowStatuses)[number];

/**
 * Where a row was read from. Provenance, not progress: it says which list the row came off, so a row
 * can be linked to the right page and badged. The reader filters by stage, never by this.
 */
export const sources = ["listed", "stated", "proposed"] as const;
export type Source = (typeof sources)[number];

/**
 * How far along the pipeline a row is: submitted, verified, formalized, solved. `formalized` rows have
 * a totum program, so an answer can be checked; `formalizing` rows are still waiting for one and belong
 * to /formalize. Solve lists the formalized ones.
 */
export const stages = ["formalized", "formalizing"] as const;
export type Stage = (typeof stages)[number];

/** The default stage: only what can be answered. Pick "all" to see what is still being formalized too. */
export const formalized: Stage = "formalized";

/** Listed problems are the ones with a program; everything being stated or sent in still needs one. */
export const stageOf = (row: Pick<CatalogRow, "source">): Stage => (row.source === "listed" ? "formalized" : "formalizing");

/** Whole problems, or only the pieces of a reduction (docs/reductions.md). */
export const shapes = ["all", "whole", "pieces"] as const;
export type Shape = (typeof shapes)[number];

export const catalogSorts = ["hot", "top", "bounty", "answers", "new", "title"] as const;
export type CatalogSort = (typeof catalogSorts)[number];

export const catalogPageSize = 25;

/** Live numbers for a problem, from GET /api/problems/ranked (the ranking module's RankedProblem). */
export interface LiveStats {
  id: string;
  kind: "listed" | "proposed";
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
 * One spelling for each field. The same field arrives capitalised from the lists read in (Wikipedia's
 * headings) and in lower case from the problems made through the API, so "Fluid dynamics" and "fluid
 * dynamics" would read as two fields and split the rows between them. Spellings are matched with
 * `fold`, and the one that sorts first wins, which is the capitalised one: house sentence case, and the
 * same answer whatever order the rows arrived in.
 */
function oneSpellingPerField(rows: readonly { field: string | null }[]): Map<string, string> {
  const best = new Map<string, string>();
  for (const { field } of rows) {
    if (!field) continue;
    const key = fold(field);
    const seen = best.get(key);
    if (seen === undefined || field < seen) best.set(key, field);
  }
  return best;
}

/**
 * One row per problem. Listed problems come first (open before proved, real before pipeline tests),
 * then those being stated in their own order, then proposed problems the API knows. `live` adds votes,
 * bounties, answers and the hot score where the API has them; without it every count is 0. `counts`, when
 * the API has them, are every problem's votes, the ones being stated too; they win over `live`'s. Every
 * row that names the same field gets the same spelling of it (`oneSpellingPerField`).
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
  const proposedRows = (live ?? [])
    .filter((row) => row.kind === "proposed" && !seen.has(row.id))
    .map((row) => ({
      id: row.id,
      source: "proposed" as const,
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
  const built = [...listedRows, ...statedRows, ...proposedRows];
  const fields = oneSpellingPerField(built);
  return built.map((row, order) => {
    const s = stats.get(row.id);
    return {
      ...row,
      order,
      field: row.field === null ? null : (fields.get(fold(row.field)) ?? row.field),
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
  stage: Or<Stage>;
  effort: Or<Effort>;
  reach: Or<Reach>;
  use: Or<Use>;
  shape: Shape;
  sort: CatalogSort;
  /** 1-based. Clamped to the last page when the rows are known. */
  page: number;
}

export const blankCatalogQuery: CatalogQuery = { q: "", status: unproved, topic: any, stage: formalized, effort: any, reach: any, use: any, shape: "all", sort: "hot", page: 1 };

export type RawQuery = Record<string, string | string[] | undefined>;

const first = (raw: RawQuery, key: string): string => {
  const value = raw[key];
  return (Array.isArray(value) ? value[0] : value) ?? "";
};
const oneOf = <T extends string>(value: string, allowed: readonly T[], fallback: T): T =>
  (allowed as readonly string[]).includes(value) ? (value as T) : fallback;

/**
 * An address from before the stage filter asked for a provenance; read it as the stage it meant. A Map,
 * not an object, so a crafted `?source=__proto__` finds nothing instead of an inherited property.
 */
const stageOfSource = new Map<string, Or<Stage>>([
  ["listed", formalized],
  ["stated", "formalizing"],
  ["proposed", "formalizing"],
  [any, any],
]);

/** Read a query from the URL. Anything unknown falls back to its default, so no URL breaks the page. */
export function parseCatalogQuery(raw: RawQuery): CatalogQuery {
  const page = Number.parseInt(first(raw, "page"), 10);
  const stage = first(raw, "stage");
  return {
    q: first(raw, "q").trim().slice(0, 200),
    status: oneOf<Or<RowStatus> | typeof unproved>(first(raw, "status"), [...rowStatuses, any, unproved], unproved),
    topic: oneOf<Or<Topic>>(first(raw, "topic"), topics, any),
    stage: stage ? oneOf<Or<Stage>>(stage, [...stages, any], formalized) : (stageOfSource.get(first(raw, "source")) ?? formalized),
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
  if (query.stage !== formalized) params.set("stage", query.stage);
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
  query.stage !== formalized ||
  query.effort !== any ||
  query.reach !== any ||
  query.use !== any ||
  query.shape !== "all";

/** Lower case, accents removed, so "Erdos" finds "Erdős" and "ESCAPE" finds "escape". */
export const fold = (text: string): string => text.normalize("NFKD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export interface CatalogChoice<T extends string> {
  value: Or<T>;
  count: number;
}

/**
 * The choices for each filter, with how many rows each would leave, as the server counts them
 * (proposals.Table): a field's own filter is lifted while counting it, and a value no row has is left out.
 */
export interface CatalogFacets {
  status: { value: Or<RowStatus> | typeof unproved; count: number }[];
  topic: CatalogChoice<Topic>[];
  stage: CatalogChoice<Stage>[];
  effort: CatalogChoice<Effort>[];
  reach: CatalogChoice<Reach>[];
  use: CatalogChoice<Use>[];
  shape: { value: Shape; count: number }[];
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
