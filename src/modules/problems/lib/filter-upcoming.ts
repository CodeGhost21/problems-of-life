// Reading the "being stated" list from the URL. The same idea as filter-problems.ts, for a list
// that has no status and no kind, because nothing here can be answered yet. Its params carry a `u`
// so both lists can live on one page without reading each other's URL.

import { any, clampShow, fold, pageSize, type Or, type RawQuery } from "./filter-problems.ts";
import { topics, type Topic, type UpcomingProblem } from "../types.ts";

export const upcomingSorts = ["default", "title", "topic"] as const;
export type UpcomingSort = (typeof upcomingSorts)[number];

export interface UpcomingQuery {
  q: string;
  topic: Or<Topic>;
  /** The heading it was listed under, e.g. "Fluid dynamics". Free text: the data decides. */
  field: string;
  sort: UpcomingSort;
  show: number;
}

export const blankUpcomingQuery: UpcomingQuery = { q: "", topic: any, field: any, sort: "default", show: pageSize };

const first = (raw: RawQuery, key: string): string => {
  const value = raw[key];
  return (Array.isArray(value) ? value[0] : value) ?? "";
};

/** Read the list's query from the URL. Unknown values fall back, so no URL can break the page. */
export function parseUpcomingQuery(raw: RawQuery, fields: string[]): UpcomingQuery {
  const sort = first(raw, "usort");
  const topic = first(raw, "utopic");
  const field = first(raw, "ufield");
  return {
    q: first(raw, "uq").trim().slice(0, 200),
    topic: (topics as readonly string[]).includes(topic) ? (topic as Topic) : any,
    field: fields.includes(field) ? field : any,
    sort: (upcomingSorts as readonly string[]).includes(sort) ? (sort as UpcomingSort) : "default",
    show: clampShow(first(raw, "ushow")),
  };
}

/** The query as a search string, leaving out whatever is still at its default. */
export function toUpcomingSearch(query: UpcomingQuery): string {
  const params = new URLSearchParams();
  if (query.q) params.set("uq", query.q);
  if (query.topic !== any) params.set("utopic", query.topic);
  if (query.field !== any) params.set("ufield", query.field);
  if (query.sort !== "default") params.set("usort", query.sort);
  if (query.show !== pageSize) params.set("ushow", String(query.show));
  const search = params.toString();
  return search ? `?${search}` : "";
}

export const isUpcomingNarrowed = (query: UpcomingQuery): boolean =>
  query.q !== "" || query.topic !== any || query.field !== any || query.sort !== "default";

const haystack = (problem: UpcomingProblem): string =>
  fold([problem.title, problem.summary, problem.field ?? "", problem.source ?? ""].join("\n"));

function matches(problem: UpcomingProblem, query: UpcomingQuery, except?: "topic" | "field"): boolean {
  if (query.q) {
    const text = haystack(problem);
    if (!fold(query.q).split(/\s+/).filter(Boolean).every((word) => text.includes(word))) return false;
  }
  if (except !== "topic" && query.topic !== any && problem.topic !== query.topic) return false;
  if (except !== "field" && query.field !== any && problem.field !== query.field) return false;
  return true;
}

/** Every heading the listed problems carry, in the order a reader meets them. */
export function upcomingFields(problems: UpcomingProblem[]): string[] {
  return [...new Set(problems.map((problem) => problem.field).filter((field): field is string => Boolean(field)))].sort();
}

export interface UpcomingChoice {
  value: string;
  count: number;
}

export interface UpcomingFacets {
  topic: UpcomingChoice[];
  field: UpcomingChoice[];
}

/** Counts taken with the choice's own filter lifted, so each says what picking it would show. */
export function upcomingFacetsFor(problems: UpcomingProblem[], query: UpcomingQuery): UpcomingFacets {
  const count = (pool: UpcomingProblem[], is: (problem: UpcomingProblem) => boolean) => pool.filter(is).length;
  const forTopic = problems.filter((problem) => matches(problem, query, "topic"));
  const forField = problems.filter((problem) => matches(problem, query, "field"));
  const listedTopics = new Set(problems.map((problem) => problem.topic));
  return {
    topic: [
      { value: any, count: forTopic.length },
      ...topics
        .filter((topic) => listedTopics.has(topic))
        .map((topic) => ({ value: topic as string, count: count(forTopic, (problem) => problem.topic === topic) })),
    ],
    field: [
      { value: any, count: forField.length },
      ...upcomingFields(problems).map((field) => ({
        value: field,
        count: count(forField, (problem) => problem.field === field),
      })),
    ],
  };
}

/**
 * Ours first, then the gaps litmas names in its own map, then everything read off an outside list.
 * The middle group is nearest to being listable: each gap already names the programs it builds on.
 */
const rank = (problem: UpcomingProblem): number =>
  !problem.source ? 0 : problem.source === "Written by us" ? 1 : problem.source.startsWith("litmas") ? 2 : 3;

const order: Record<UpcomingSort, (a: UpcomingProblem, b: UpcomingProblem) => number> = {
  default: (a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title),
  title: (a, b) => a.title.localeCompare(b.title),
  topic: (a, b) => topics.indexOf(a.topic) - topics.indexOf(b.topic) || a.title.localeCompare(b.title),
};

export interface UpcomingPage {
  rows: UpcomingProblem[];
  total: number;
  remaining: number;
  nextShow: number | null;
}

export function selectUpcoming(problems: UpcomingProblem[], query: UpcomingQuery): UpcomingPage {
  const matched = problems.filter((problem) => matches(problem, query)).sort(order[query.sort]);
  const rows = matched.slice(0, query.show);
  const remaining = matched.length - rows.length;
  return { rows, total: matched.length, remaining, nextShow: remaining > 0 ? query.show + pageSize : null };
}
