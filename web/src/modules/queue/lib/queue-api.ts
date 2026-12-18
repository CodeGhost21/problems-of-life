import { getPublic } from "@/shared/api";
import type { PipelineStats, QueueKind, QueuePage } from "../types";
import { statsQuery, type StatsRange } from "./stats-range";

/** The public queue: the first `limit` items (oldest first) of one kind, or of all. No sign-in. */
export function fetchQueue(kind: QueueKind | "all", limit: number) {
  const query = new URLSearchParams({ limit: String(limit) });
  if (kind !== "all") query.set("kind", kind);
  return getPublic<QueuePage>(`/api/queue?${query}`);
}

/** What went through the pipelines over a range of days. No sign-in. */
export function fetchStats(range: StatsRange) {
  return getPublic<PipelineStats>(`/api/queue/stats?${statsQuery(range)}`);
}
