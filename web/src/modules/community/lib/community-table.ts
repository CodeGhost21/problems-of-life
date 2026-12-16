import { getPublic, useApiData, type ApiError, type Loaded } from "@/shared/api";
import type { CommunityProblemSummary } from "../types";

export const queueSorts = ["new", "votes", "bounty", "title"] as const;
export type QueueSort = (typeof queueSorts)[number];
export const queuePageSize = 10;

export const anyTag = "all";

export interface QueueQuery {
  q: string;
  /** One tag, or "all". */
  tag: string;
  sort: QueueSort;
  page: number;
}

/** The query from the page's address: anything unknown falls back to the default. */
export function parseQueueQuery(params: URLSearchParams): QueueQuery {
  const sort = params.get("sort") as QueueSort | null;
  const page = Number.parseInt(params.get("page") ?? "1", 10);
  return { q: (params.get("q") ?? "").trim(), tag: params.get("tag") || anyTag, sort: sort && queueSorts.includes(sort) ? sort : "new", page: Number.isFinite(page) && page > 0 ? page : 1 };
}

/** Approved statements only: the ones that can be formalized. */
export const approvedOnly = (problems: readonly CommunityProblemSummary[]): CommunityProblemSummary[] => problems.filter((p) => p.status === "approved");

const sorters: Record<QueueSort, (a: CommunityProblemSummary, b: CommunityProblemSummary) => number> = {
  new: (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  votes: (a, b) => b.votes - a.votes || Date.parse(b.createdAt) - Date.parse(a.createdAt),
  bounty: (a, b) => b.bountyCents - a.bountyCents || Date.parse(b.createdAt) - Date.parse(a.createdAt),
  title: (a, b) => a.title.localeCompare(b.title),
};

export interface QueuePage {
  rows: CommunityProblemSummary[];
  total: number;
  page: number;
  pages: number;
  from: number;
  to: number;
}

/** Filter by the search words (title, tags, author, id), sort, and cut one page. Pure, so it can be tested. */
export function selectQueue(problems: readonly CommunityProblemSummary[], query: QueueQuery): QueuePage {
  const words = query.q.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = (p: CommunityProblemSummary) => `${p.title} ${p.tags.join(" ")} ${p.author.handle} ${p.id}`.toLowerCase();
  const rows = problems
    .filter((p) => (query.tag === anyTag || p.tags.includes(query.tag)) && words.every((w) => hay(p).includes(w)))
    .sort(sorters[query.sort]);
  const pages = Math.max(1, Math.ceil(rows.length / queuePageSize));
  const page = Math.min(query.page, pages);
  const start = (page - 1) * queuePageSize;
  return { rows: rows.slice(start, start + queuePageSize), total: rows.length, page, pages, from: rows.length ? start + 1 : 0, to: Math.min(rows.length, start + queuePageSize) };
}

/**
 * The tags to offer, most used first, each with how many statements it would leave. The tag filter itself
 * is lifted while counting, so the numbers say what picking a tag would show; the search still applies.
 */
export function queueTags(problems: readonly CommunityProblemSummary[], query: QueueQuery): { value: string; count: number }[] {
  const pool = selectQueue(problems, { ...query, tag: anyTag, page: 1 });
  const words = query.q.toLowerCase().split(/\s+/).filter(Boolean);
  const matching = problems.filter((p) => words.every((w) => `${p.title} ${p.tags.join(" ")} ${p.author.handle} ${p.id}`.toLowerCase().includes(w)));
  const counts = new Map<string, number>();
  for (const p of matching) for (const tag of new Set(p.tags)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  const tags = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([value, count]) => ({ value, count }));
  return [{ value: anyTag, count: pool.total }, ...tags];
}

/** The API answers at most this many rows in one read, so a full queue takes several. */
const queueReadSize = 200;
/** A stop so a server that ignores `offset` can never loop for ever: 20 reads is 4,000 statements. */
const queueMaxReads = 20;

/**
 * Every approved statement, read a page at a time. The list does not say which are formalized; a
 * formalized one links onward from its page.
 *
 * Reading stops as soon as a page brings no id we have not already seen. That is what makes this safe
 * against a server that caps the rows and ignores `offset`: such a server answers the same first page
 * for every read, the second read adds nothing new, and we stop with those rows rather than looping.
 */
export function useWaitingStatements(): Loaded<CommunityProblemSummary[]> {
  const [state] = useApiData(() => readAllApproved(readQueuePage), "formalize-queue");
  return state;
}

/** One read of the public list, as the API answers it. */
export type QueueRead = (offset: number, limit: number) => Promise<QueueReadResult>;
type QueueReadResult = { ok: true; data: { problems?: CommunityProblemSummary[]; total?: number } } | { ok: false; error: ApiError };

const readQueuePage: QueueRead = (offset, limit) =>
  getPublic<{ problems: CommunityProblemSummary[]; total?: number }>(`/api/community/problems?limit=${limit}&offset=${offset}`) as Promise<QueueReadResult>;

/**
 * Read page after page until the queue is exhausted, then keep the approved ones. Pure in `read`, so it
 * can be tested.
 *
 * A read that fails is the caller's error, whichever page it was on. Keeping the pages we already have
 * would show a short queue with a confident count and no sign anything was missing, which is the fault
 * this paging was written to cure; `Fetched` offers a retry instead.
 */
export async function readAllApproved(read: QueueRead): Promise<{ ok: true; data: CommunityProblemSummary[] } | { ok: false; error: ApiError }> {
  const all: CommunityProblemSummary[] = [];
  const seen = new Set<string>();
  for (let page = 0; page < queueMaxReads; page += 1) {
    const result = await read(page * queueReadSize, queueReadSize);
    if (!result.ok) return result;
    const rows = result.data.problems ?? [];
    const fresh = rows.filter((problem) => !seen.has(problem.id));
    for (const problem of fresh) seen.add(problem.id);
    all.push(...fresh);
    if (fresh.length === 0 || rows.length < queueReadSize) break;
    if (typeof result.data.total === "number" && all.length >= result.data.total) break;
  }
  return { ok: true, data: approvedOnly(all) };
}
