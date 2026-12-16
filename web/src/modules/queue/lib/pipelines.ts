import { queueKinds, type QueueItem, type QueueKind, type QueuePage } from "../types";

/** The order a thing moves through the stages, front to back. A stage not listed here goes last. */
const stageOrder = [
  "awaiting_screening",
  "awaiting_review",
  "awaiting_formalization",
  "formalizing",
  "needs_work",
  "awaiting_approval",
  "awaiting_check",
  "checking",
  "awaiting_points_review",
  "payout_queued",
  "payout_needs_retry",
];

const rank = (stage: string) => {
  const at = stageOrder.indexOf(stage);
  return at === -1 ? stageOrder.length : at;
};

export interface PipelineStage {
  stage: string;
  /** The API's English words, for a stage this site has no words for. */
  label: string;
  count: number;
  /** When the oldest listed item at this stage was sent; null when none of them is in the list. */
  oldest: string | null;
}

export interface Pipeline {
  kind: QueueKind;
  total: number;
  stages: PipelineStage[];
  /** The largest stage count in this pipeline, so a bar can be drawn against it. */
  peak: number;
  /** When the oldest listed item in this pipeline was sent; null when none is in the list. */
  oldest: string | null;
}

const older = (a: string | null, b: string) => (a === null || Date.parse(b) < Date.parse(a) ? b : a);

/** One pipeline per kind, always all of them, with its stages in the order work moves through them. */
export function buildPipelines(overview: QueuePage, items: readonly QueueItem[]): Pipeline[] {
  return queueKinds.map((kind) => {
    const mine = items.filter((item) => item.kind === kind);
    const stages = overview.counts.byStage
      .filter((s) => s.kind === kind)
      .map((s): PipelineStage => ({
        stage: s.stage,
        label: s.label,
        count: s.count,
        oldest: mine.filter((item) => item.stage === s.stage).reduce<string | null>((acc, item) => older(acc, item.since), null),
      }))
      .sort((a, b) => rank(a.stage) - rank(b.stage));
    return {
      kind,
      total: overview.counts.byKind[kind] ?? 0,
      stages,
      peak: Math.max(0, ...stages.map((s) => s.count)),
      oldest: mine.reduce<string | null>((acc, item) => older(acc, item.since), null),
    };
  });
}

/** "3 days ago" style words for how long something has waited, in the reader's language. */
export function waited(since: string, now: string, locale: string): string {
  const seconds = Math.max(0, (Date.parse(now) - Date.parse(since)) / 1000);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [["day", 86400], ["hour", 3600], ["minute", 60]];
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  for (const [unit, size] of units) {
    if (seconds >= size) return format.format(-Math.floor(seconds / size), unit);
  }
  return format.format(0, "second");
}
