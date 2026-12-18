import { getPublic, type ApiResult } from "@/shared/api";
import { errorAt, loadQuery, QueueStatsDocument, type QueueStatsQuery } from "@/shared/graphql";
import type { PipelineStats, QueueKind, QueuePage, StatsBucket, StatsCounts, StatsKind } from "../types";
import type { StatsRange } from "./stats-range";

/** The public queue: the first `limit` items (oldest first) of one kind, or of all. No sign-in. */
export function fetchQueue(kind: QueueKind | "all", limit: number) {
  const query = new URLSearchParams({ limit: String(limit) });
  if (kind !== "all") query.set("kind", kind);
  return getPublic<QueuePage>(`/api/queue?${query}`);
}

type GraphStats = NonNullable<QueueStatsQuery["queueStats"]>;
type GraphCounts = { kind: string; sent: number; outcomes: unknown; repaired: number };

const counts = <T extends GraphCounts>(c: T) => ({ ...c, kind: c.kind as StatsKind, outcomes: (c.outcomes ?? {}) as Record<string, number> });

/** GraphQL's queueStats as the module's: lists that came back null are empty, outcomes are the count per key. */
export function statsFromGraph(g: GraphStats): PipelineStats {
  return {
    ...g,
    bucket: g.bucket as StatsBucket,
    kinds: (g.kinds ?? []).map(counts),
    series: (g.series ?? []).map(counts),
    people: (g.people ?? []).map((p) => ({ ...p, kinds: (p.kinds ?? []).map(counts) as StatsCounts[] })),
  };
}

/**
 * What went through the pipelines over a range of days: the persisted GraphQL query QueueStats, so the
 * CDN and the server keep each range's answer for a minute. No sign-in.
 */
export async function fetchStats(range: StatsRange): Promise<ApiResult<PipelineStats>> {
  const result = await loadQuery(QueueStatsDocument, { from: range.from, to: range.to, bucket: range.bucket }, { ttl: "max-age" });
  if (!result.ok) return result;
  const stats = result.data.queueStats;
  if (!stats) {
    return { ok: false, error: errorAt(result.errors, "queueStats") ?? { kind: "http", status: 502, code: "internal", message: "The pipeline numbers did not come back." } };
  }
  return { ok: true, data: statsFromGraph(stats) };
}
