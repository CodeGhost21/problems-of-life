// Reading the problem list from a URL: which problems to show, in what order, and how many.
// Pure functions over a Problem[]. No file reads, no request data, so the page and the tests can
// both call them. The URL is the whole state: a filtered list can be linked, bookmarked and shared,
// and it renders the same on a cold load with JavaScript turned off.

import type { Status } from "@/shared/design-system";
// Spelled with its extension, and reached relatively, so `node` can run scripts/check-problems.ts
// against this file without a bundler. Everything else in src/ imports without one.
import { kinds, topics, type Kind, type Problem, type Topic } from "../types.ts";

/** Status values in the order a reader wants them: unfinished work first. */
export const statuses = ["open", "proved", "refuted"] as const satisfies readonly Status[];

export const sorts = ["default", "open-first", "title", "topic"] as const;
export type Sort = (typeof sorts)[number];

/** How many problems one page reveals. `Show more` adds another page of them. */
export const pageSize = 20;

/** The value that means "do not filter on this field". Not a status, topic or kind. */
export const any = "all";
export type Or<T extends string> = T | typeof any;

/** Which fields a reader can narrow the list by. */
export type Field = "topic" | "status" | "kind";

export interface Query {
  q: string;
  topic: Or<Topic>;
  status: Or<Status>;
  kind: Or<Kind>;
  sort: Sort;
  /** How many rows are revealed. Always at least one page. */
  show: number;
}

export const blankQuery: Query = { q: "", topic: any, status: any, kind: any, sort: "default", show: pageSize };

/** The URL search params of a page, as a plain record (see `Object.fromEntries(useSearchParams()[0])`). */
export type RawQuery = Record<string, string | string[] | undefined>;

const first = (raw: RawQuery, key: string): string => {
  const value = raw[key];
  return (Array.isArray(value) ? value[0] : value) ?? "";
};

/**
 * How many rows a `show` param may reveal: a page at a time, and never so many that one URL can
 * bury the server in work. Shared with the list of problems being stated.
 */
export function clampShow(raw: string): number {
  const show = Number.parseInt(raw, 10);
  return Number.isFinite(show) ? Math.min(Math.max(show, pageSize), 10_000) : pageSize;
}

const oneOf = <T extends string>(value: string, allowed: readonly T[]): Or<T> =>
  (allowed as readonly string[]).includes(value) ? (value as T) : any;

/**
 * Read a query from the URL. Anything unknown falls back to its default, so no hand-typed URL can
 * break the page: `?topic=banana&show=-5` lists everything from the start.
 */
export function parseQuery(raw: RawQuery): Query {
  const sort = first(raw, "sort");
  return {
    q: first(raw, "q").trim().slice(0, 200),
    topic: oneOf(first(raw, "topic"), topics),
    status: oneOf(first(raw, "status"), statuses),
    kind: oneOf(first(raw, "kind"), kinds),
    sort: (sorts as readonly string[]).includes(sort) ? (sort as Sort) : "default",
    show: clampShow(first(raw, "show")),
  };
}

/** The query as a search string, leaving out every field still at its default, so URLs stay short. */
export function toSearch(query: Query): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.topic !== any) params.set("topic", query.topic);
  if (query.status !== any) params.set("status", query.status);
  if (query.kind !== any) params.set("kind", query.kind);
  if (query.sort !== "default") params.set("sort", query.sort);
  if (query.show !== pageSize) params.set("show", String(query.show));
  const search = params.toString();
  return search ? `?${search}` : "";
}

/** True when the reader has narrowed the list at all. Paging further is not narrowing. */
export const isNarrowed = (query: Query): boolean =>
  query.q !== "" || query.topic !== any || query.status !== any || query.kind !== any || query.sort !== "default";

/** Lower case, accents removed, so "Erdos" finds "Erdős" and "ESCAPE" finds "escape". */
export const fold = (text: string): string =>
  text.normalize("NFKD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Everything about a problem that a search looks at, including the statement the judge pins. */
const haystack = (problem: Problem): string =>
  fold([problem.id, problem.title, problem.proves, problem.doesNotProve, problem.theorem, problem.source, problem.statement].join("\n"));

/** Every word of the search has to appear somewhere in the problem, in any order. */
function matchesWords(problem: Problem, q: string): boolean {
  if (!q) return true;
  const text = haystack(problem);
  return fold(q).split(/\s+/).filter(Boolean).every((word) => text.includes(word));
}

/**
 * Does this problem belong in the list?
 * `except` lifts one field's filter, which is how each filter counts what choosing it would show.
 */
function matches(problem: Problem, query: Query, except?: Field): boolean {
  if (!matchesWords(problem, query.q)) return false;
  if (except !== "topic" && query.topic !== any && problem.topic !== query.topic) return false;
  if (except !== "status" && query.status !== any && problem.status !== query.status) return false;
  if (except !== "kind" && query.kind !== any && problem.kind !== query.kind) return false;
  return true;
}

const at = <T extends string>(values: readonly T[], value: T): number => values.indexOf(value);

const byTitle = (a: Problem, b: Problem): number => a.title.localeCompare(b.title);
const realFirst = (a: Problem, b: Problem): number =>
  Number(a.kind === "pipeline-test") - Number(b.kind === "pipeline-test");
const openFirst = (a: Problem, b: Problem): number =>
  at(statuses as readonly Status[], a.status) - at(statuses as readonly Status[], b.status);
const byTopic = (a: Problem, b: Problem): number => at(topics, a.topic) - at(topics, b.topic);

/** Every sort ends in a title comparison, so the order never depends on how the folders were read. */
const order: Record<Sort, (a: Problem, b: Problem) => number> = {
  default: (a, b) => realFirst(a, b) || byTitle(a, b),
  "open-first": (a, b) => openFirst(a, b) || realFirst(a, b) || byTitle(a, b),
  title: byTitle,
  topic: (a, b) => byTopic(a, b) || realFirst(a, b) || byTitle(a, b),
};

/** One choice in one filter, with the number of problems it would leave. */
export interface Choice<T extends string> {
  value: Or<T>;
  count: number;
}

export interface Facets {
  topic: Choice<Topic>[];
  status: Choice<Status>[];
  kind: Choice<Kind>[];
}

/**
 * The choices for one filter. Counts are taken with this field's own filter lifted, so they say
 * what picking a choice would show rather than what is on screen. Values that no listed problem has
 * are left out, so the controls only ever offer a choice that exists.
 */
function choicesFor<T extends string>(
  problems: Problem[],
  query: Query,
  field: Field,
  values: readonly T[],
  of: (problem: Problem) => T,
): Choice<T>[] {
  const pool = problems.filter((problem) => matches(problem, query, field));
  const listed = new Set(problems.map(of));
  return [
    { value: any, count: pool.length },
    ...values
      .filter((value) => listed.has(value))
      .map((value) => ({ value: value as Or<T>, count: pool.filter((problem) => of(problem) === value).length })),
  ];
}

export function facetsFor(problems: Problem[], query: Query): Facets {
  return {
    topic: choicesFor(problems, query, "topic", topics, (problem) => problem.topic),
    status: choicesFor(problems, query, "status", statuses as readonly Status[], (problem) => problem.status),
    kind: choicesFor(problems, query, "kind", kinds, (problem) => problem.kind),
  };
}

/**
 * Is this filter worth showing? One choice plus `all` narrows nothing, so the control stays hidden
 * until the catalogue has something to narrow. Nothing to configure: the data decides.
 */
export const worthShowing = (choices: Choice<string>[]): boolean => choices.length > 2;

export interface Page {
  /** The problems to render: the matches, cut to `show`. */
  rows: Problem[];
  /** How many matched before paging. */
  total: number;
  /** How many are left below the fold. */
  remaining: number;
  /** The `show` value that reveals one more page, or null when everything is already shown. */
  nextShow: number | null;
}

/** Filter, sort and cut the list for one query. */
export function selectProblems(problems: Problem[], query: Query): Page {
  const matched = problems.filter((problem) => matches(problem, query)).sort(order[query.sort]);
  const rows = matched.slice(0, query.show);
  const remaining = matched.length - rows.length;
  return { rows, total: matched.length, remaining, nextShow: remaining > 0 ? query.show + pageSize : null };
}
