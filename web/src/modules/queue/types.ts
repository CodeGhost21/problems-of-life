// Shapes of GET /api/queue (pol-golang-backend docs/api.md, "The public queue"). Plain types only.

export type QueueKind = "proposal" | "formalization" | "answer" | "points_review" | "payout";

export const queueKinds: readonly QueueKind[] = ["proposal", "formalization", "answer", "points_review", "payout"];

export interface QueueItem {
  kind: QueueKind;
  id: string;
  title: string;
  /** A stage key, such as `awaiting_screening`. */
  stage: string;
  /** The API's English words for the stage, for a stage this site has no words for. */
  stageLabel: string;
  /** ISO time with milliseconds: when it was sent. */
  since: string;
  /** A public GitHub handle, or null. */
  author: string | null;
  /** A site path, or null. */
  link: string | null;
  /** A proposal's statement score, 0 to 100, once it has one. */
  qualityScore: number | null;
}

export interface QueueStageCount {
  kind: QueueKind;
  stage: string;
  label: string;
  count: number;
}

export interface QueuePage {
  generatedAt: string;
  counts: { total: number; byKind: Record<QueueKind, number>; byStage: QueueStageCount[] };
  /** In flight but not shown: withheld by screening, or private. */
  hidden: number;
  /** A kind had more than the API reads; counts are then a floor. */
  truncated: boolean;
  total: number;
  limit: number;
  offset: number;
  items: QueueItem[];
}

// Shapes of the GraphQL field queueStats, the same as GET /api/queue/stats (pol-golang-backend docs/api.md,
// "Pipeline stats"); lib/queue-api.ts maps the GraphQL answer to them. Counted by the day an item was sent,
// with its outcome as it stands now.

export type StatsKind = "proposal" | "formalization" | "answer";

export const statsKinds: readonly StatsKind[] = ["proposal", "formalization", "answer"];

export type StatsBucket = "day" | "week" | "month";

/** Outcome keys per kind; the API always sends all of a kind's keys. */
export const outcomeKeys: Record<StatsKind, readonly string[]> = {
  proposal: ["waiting", "approved", "rejected"],
  formalization: ["waiting", "approved", "rejected", "invalid"],
  answer: ["waiting", "proved", "not_proved", "error"],
};

export interface StatsCounts {
  kind: StatsKind;
  sent: number;
  outcomes: Record<string, number>;
  /** Formalizations the pipeline repaired for their author; 0 for other kinds. */
  repaired: number;
}

export interface StatsKindTotals extends StatsCounts {
  /** How many have a decision time. */
  decided: number;
  medianDecisionSeconds: number | null;
  p90DecisionSeconds: number | null;
}

export interface StatsSeriesPoint extends StatsCounts {
  /** `YYYY-MM-DD`: the first day of the bucket (may be before `from`). */
  start: string;
}

export interface StatsPerson {
  handle: string;
  sent: number;
  /** All three kinds, in order. */
  kinds: StatsCounts[];
}

export interface PipelineStats {
  generatedAt: string;
  from: string;
  to: string;
  bucket: StatsBucket;
  kinds: StatsKindTotals[];
  /** Every bucket for every kind, oldest first. */
  series: StatsSeriesPoint[];
  /** The top 100 senders in the range. */
  people: StatsPerson[];
  peopleTotal: number;
  unattributed: number;
}
