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
