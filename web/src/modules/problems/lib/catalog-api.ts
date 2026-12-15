import type { AnswerIntake } from "@/shared/answer-intake";
import { getPublic, type ApiResult } from "@/shared/api";
import type { Effort, GrandBounty, Kind, Problem, Reach, Reduction, Topic, UpcomingProblem } from "../types";

// The problems are the API's: GET /api/catalog (summaries), /api/catalog/{id} (one problem in full) and
// /api/catalog/site (the totum release, how answers arrive, the grand bounties, the credit). Nothing is
// baked into the build. Each answer is kept in memory for CACHE_MS, so moving between pages does not ask
// again; a failed request is never kept. Shapes: docs/api.md, "The catalog".

/** One problem as a list shows it. `kind` stated means it cannot be answered yet. */
export interface CatalogSummary {
  id: string;
  title: string;
  kind: Kind | "stated";
  state: "open" | "proved" | "stated";
  answerable: boolean;
  topic: string;
  /** The heading it was listed under where it came from. */
  field: string;
  summary: string;
  tags: string[];
  /**
   * What answering it takes, and how many people it bears on, for the hand-written problems. The API
   * passes them through from the data file; they are optional so an older API still parses.
   */
  effort?: Effort;
  reach?: Reach;
  source: { id: string; label: string; license: string } | null;
  parent: string | null;
  pieces: { total: number; proved: number } | null;
}

/** The credit for one file of problems being stated. */
export interface CatalogSource {
  id: string;
  file: string;
  label: string;
  note: string;
  attribution: string;
  license: string;
  fetched: string;
  count: number;
}

export interface CatalogDetail extends CatalogSummary {
  theorem?: string;
  proves?: string;
  doesNotProve?: string;
  /** problem.json's "source": where the problem comes from. */
  origin?: string;
  statement?: string;
  statementSha256?: string;
  program?: string;
  plan: string | null;
  gap: string | null;
  reduction: Reduction | null;
  children: string[];
  createdAt: string | null;
  /** The object the data file holds, for a problem being stated. */
  entry?: Record<string, unknown>;
  credit?: string;
  sourceInfo: CatalogSource | null;
}

export interface CatalogSite {
  totumVersion: string;
  intake: AnswerIntake;
  grandBounties: GrandBounty[];
  sources: CatalogSource[];
}

interface CatalogPage {
  total: number;
  offset: number;
  items: CatalogSummary[];
}

const CACHE_MS = 5 * 60_000;
const PAGE = 1000;

type Entry = { at: number; promise: Promise<ApiResult<unknown>>; done?: unknown };
const cache = new Map<string, Entry>();

/** Forget everything kept. For tests, and for a "try again" that must ask the server. */
export function resetCatalogCache(): void {
  cache.clear();
}

/** What is already known for key, without asking: lets a page that was visited before draw at once. */
export function peekCatalog<T>(key: string): T | undefined {
  const entry = cache.get(key);
  if (!entry || Date.now() - entry.at > CACHE_MS) return undefined;
  return entry.done as T | undefined;
}

function remember<T>(key: string, load: () => Promise<ApiResult<T>>): Promise<ApiResult<T>> {
  const kept = cache.get(key);
  if (kept && Date.now() - kept.at <= CACHE_MS) return kept.promise as Promise<ApiResult<T>>;
  const entry: Entry = { at: Date.now(), promise: load() };
  entry.promise = entry.promise.then((result) => {
    if (result.ok) entry.done = result.data;
    else if (cache.get(key) === entry) cache.delete(key);
    return result;
  });
  cache.set(key, entry);
  return entry.promise as Promise<ApiResult<T>>;
}

export const catalogKeys = { list: "list", site: "site", detail: (id: string) => `detail:${id}` };

/** Every problem, listed and being stated, in the catalog's order. Pages through the API until `total`. */
export function fetchCatalogList(): Promise<ApiResult<CatalogSummary[]>> {
  return remember(catalogKeys.list, async () => {
    const items: CatalogSummary[] = [];
    for (;;) {
      const page = await getPublic<CatalogPage>(`/api/catalog?limit=${PAGE}&offset=${items.length}`);
      if (!page.ok) return page;
      items.push(...page.data.items);
      if (!page.data.items.length || items.length >= page.data.total) return { ok: true, data: items };
    }
  });
}

/** One problem in full. An unknown id is an `http` error with status 404. */
export function fetchCatalogDetail(id: string): Promise<ApiResult<CatalogDetail>> {
  return remember(catalogKeys.detail(id), () => getPublic<CatalogDetail>(`/api/catalog/${encodeURIComponent(id)}`));
}

/** The totum release, how answers arrive, the grand bounties, the credit. Fetched once. */
export function fetchCatalogSite(): Promise<ApiResult<CatalogSite>> {
  return remember(catalogKeys.site, () => getPublic<CatalogSite>("/api/catalog/site"));
}

// ---- Onto the site's own types, so the catalog, the tables and the pages keep their shapes. ----

const topic = (value: string) => value as Topic;

/** A listed problem from its summary. What only the detail has (statement, program, plan) is empty. */
export function problemFromSummary(s: CatalogSummary): Problem {
  return {
    id: s.id,
    title: s.title,
    topic: topic(s.topic),
    kind: s.kind === "pipeline-test" ? "pipeline-test" : "problem",
    status: s.state === "proved" ? "proved" : "open",
    theorem: "",
    proves: s.summary,
    doesNotProve: "",
    source: "",
    statement: "",
    program: "",
    parent: s.parent,
    gap: null,
    plan: null,
    reduction: null,
    children: [],
    pieces: s.pieces ?? { total: 0, proved: 0 },
  };
}

/** A listed problem in full. */
export function problemFromDetail(d: CatalogDetail): Problem {
  return {
    ...problemFromSummary(d),
    theorem: d.theorem ?? "",
    proves: d.proves ?? d.summary,
    doesNotProve: d.doesNotProve ?? "",
    source: d.origin ?? "",
    statement: (d.statement ?? "").trimEnd(),
    program: (d.program ?? "").trimEnd(),
    gap: d.gap,
    plan: d.plan ? d.plan.trimEnd() : null,
    reduction: d.reduction,
    children: d.children,
  };
}

const humanProblems = "human-problems";

/** A problem being stated, from its summary. */
export function upcomingFromSummary(s: CatalogSummary): UpcomingProblem {
  return {
    id: s.id,
    title: s.title,
    topic: topic(s.topic),
    summary: s.summary,
    effort: s.effort,
    reach: s.reach,
    waitingOn: "",
    link: "",
    field: s.field || undefined,
    source: s.source?.label,
    license: s.source?.license || undefined,
  };
}

/**
 * A problem being stated, in full: the object its data file holds. The hand-written ones (human-problems)
 * are shown with the goal as the summary and the first source as the link.
 */
export function upcomingFromDetail(d: CatalogDetail): UpcomingProblem {
  const base = upcomingFromSummary(d);
  const entry = (d.entry ?? {}) as Partial<UpcomingProblem>;
  const merged = { ...base, ...entry, id: d.id, title: entry.title ?? d.title, topic: topic(entry.topic ?? d.topic) } as UpcomingProblem;
  if (d.source?.id === humanProblems) {
    return {
      ...merged,
      summary: entry.goal ?? entry.summary ?? d.summary,
      waitingOn: "One claim, stated in totum for every case, with unknowns, and a reference proof.",
      link: entry.sources?.[0]?.url ?? "",
      field: "Worth solving",
      source: "Written by us",
      detail: entry.claim,
    };
  }
  return merged;
}

/** Every problem, split the way the pages use them. */
export interface CatalogData {
  listed: Problem[];
  /** Every problem being stated, the hand-written ones too. */
  stated: UpcomingProblem[];
  /** The hand-written ones: a problem a person has, shown as the claim underneath it. */
  worth: UpcomingProblem[];
}

export function splitCatalog(items: CatalogSummary[]): CatalogData {
  const listed = items.filter((s) => s.kind !== "stated").map(problemFromSummary);
  const statedItems = items.filter((s) => s.kind === "stated");
  return {
    listed,
    stated: statedItems.map((s) => (s.source?.id === humanProblems ? { ...upcomingFromSummary(s), source: "Written by us", field: "Worth solving" } : upcomingFromSummary(s))),
    worth: statedItems.filter((s) => s.source?.id === humanProblems).map(upcomingFromSummary),
  };
}

/**
 * How the read-in problems have to be credited, shown wherever they are listed: every file's attribution,
 * the licence and the date of the Wikipedia read.
 */
export function creditOf(sources: CatalogSource[]): { attribution: string; license: string; fetched: string } {
  const read = sources.find((s) => s.id === "wikipedia-being-stated") ?? sources.filter((s) => s.fetched).at(-1);
  return {
    attribution: sources.map((s) => s.attribution).filter(Boolean).join(" "),
    license: read?.license ?? "",
    fetched: read?.fetched ?? "",
  };
}
