import { expect, it } from "vitest";
import type { QueueItem, QueuePage } from "../types";
import { buildPipelines, waited } from "./pipelines";

const item = (over: Partial<QueueItem>): QueueItem => ({
  kind: "proposal", id: "a", title: "t", stage: "awaiting_screening", stageLabel: "x", since: "2026-12-15T00:00:00.000Z", author: null, link: null, qualityScore: null, ...over,
});

const overview = {
  generatedAt: "2026-12-16T00:00:00.000Z",
  counts: {
    total: 6,
    byKind: { proposal: 5, formalization: 0, answer: 1, points_review: 0, payout: 0 },
    byStage: [
      { kind: "proposal", stage: "awaiting_review", label: "r", count: 2 },
      { kind: "proposal", stage: "awaiting_screening", label: "s", count: 3 },
      { kind: "answer", stage: "awaiting_check", label: "c", count: 1 },
    ],
  },
  hidden: 0, truncated: false, total: 6, limit: 200, offset: 0, items: [],
} satisfies QueuePage;

it("lists every pipeline, with stages in the order work moves through them", () => {
  const lanes = buildPipelines(overview, []);
  expect(lanes.map((l) => l.kind)).toEqual(["proposal", "formalization", "answer", "points_review", "payout"]);
  expect(lanes[0]!.stages.map((s) => s.stage)).toEqual(["awaiting_screening", "awaiting_review"]);
  expect(lanes[0]).toMatchObject({ total: 5, peak: 3 });
  expect(lanes[1]).toMatchObject({ total: 0, stages: [], peak: 0, oldest: null });
});

it("finds the oldest listed item per stage and per pipeline", () => {
  const lanes = buildPipelines(overview, [
    item({ id: "1", since: "2026-12-15T10:00:00.000Z" }),
    item({ id: "2", since: "2026-12-14T10:00:00.000Z" }),
    item({ id: "3", stage: "awaiting_review", since: "2026-12-13T10:00:00.000Z" }),
  ]);
  expect(lanes[0]!.stages.map((s) => s.oldest)).toEqual(["2026-12-14T10:00:00.000Z", "2026-12-13T10:00:00.000Z"]);
  expect(lanes[0]!.oldest).toBe("2026-12-13T10:00:00.000Z");
  expect(lanes[2]!.oldest).toBeNull();
});

it("says how long something has waited", () => {
  const now = "2026-12-16T12:00:00.000Z";
  expect(waited("2026-12-13T12:00:00.000Z", now, "en")).toBe("3 days ago");
  expect(waited("2026-12-16T09:00:00.000Z", now, "en")).toBe("3 hours ago");
  expect(waited("2026-12-16T11:55:00.000Z", now, "en")).toBe("5 minutes ago");
  expect(waited("2026-12-16T11:59:59.000Z", now, "en")).toBe("now");
});
