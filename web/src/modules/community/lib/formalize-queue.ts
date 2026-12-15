import { getPublic, useApiData, type Loaded } from "@/shared/api";
import type { CommunityProblemSummary } from "../types";

export const queueSorts = ["new", "votes", "bounty", "title"] as const;
export type QueueSort = (typeof queueSorts)[number];
export const queuePageSize = 10;

export interface QueueQuery {
  q: string;
  sort: QueueSort;
  page: number;
}

/** The query from the page's address: anything unknown falls back to the default. */
export function parseQueueQuery(params: URLSearchParams): QueueQuery {
  const sort = params.get("sort") as QueueSort | null;
  const page = Number.parseInt(params.get("page") ?? "1", 10);
  return { q: (params.get("q") ?? "").trim(), sort: sort && queueSorts.includes(sort) ? sort : "new", page: Number.isFinite(page) && page > 0 ? page : 1 };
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
  const rows = problems.filter((p) => words.every((w) => hay(p).includes(w))).sort(sorters[query.sort]);
  const pages = Math.max(1, Math.ceil(rows.length / queuePageSize));
  const page = Math.min(query.page, pages);
  const start = (page - 1) * queuePageSize;
  return { rows: rows.slice(start, start + queuePageSize), total: rows.length, page, pages, from: rows.length ? start + 1 : 0, to: Math.min(rows.length, start + queuePageSize) };
}

/** One read of the public list. The list does not say which are formalized; a formalized one links onward from its page. */
export function useWaitingStatements(): Loaded<CommunityProblemSummary[]> {
  const [state] = useApiData(async () => {
    const result = await getPublic<{ problems: CommunityProblemSummary[] }>("/api/community/problems?limit=500");
    return result.ok ? { ok: true as const, data: approvedOnly(result.data.problems) } : result;
  }, "formalize-queue");
  return state;
}
