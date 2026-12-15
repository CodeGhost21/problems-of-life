import { expect, test } from "vitest";
import { approvedOnly, parseQueueQuery, selectQueue, queuePageSize } from "./formalize-queue";
import type { CommunityProblemSummary } from "../types";

const make = (id: string, over: Partial<CommunityProblemSummary> = {}): CommunityProblemSummary =>
  ({ id, title: id, tags: [], author: { handle: "a" }, votes: 0, bountyCents: 0, createdAt: "2026-01-01", status: "approved", ...over });
const q = (over = {}) => ({ q: "", sort: "new" as const, page: 1, ...over });

test("keeps only approved statements", () => {
  expect(approvedOnly([make("c-1"), make("c-2", { status: "pending" }), make("c-3", { status: "rejected" })]).map((p) => p.id)).toEqual(["c-1"]);
});

test("sorts newest first by default and by votes or bounty on request", () => {
  const rows = [make("c-1", { createdAt: "2026-01-01", votes: 5 }), make("c-2", { createdAt: "2026-02-01", bountyCents: 900 })];
  expect(selectQueue(rows, q()).rows.map((p) => p.id)).toEqual(["c-2", "c-1"]);
  expect(selectQueue(rows, q({ sort: "votes" })).rows[0].id).toBe("c-1");
  expect(selectQueue(rows, q({ sort: "bounty" })).rows[0].id).toBe("c-2");
});

test("search matches every word across title, tags and author", () => {
  const rows = [make("c-1", { title: "Inner core rotation", tags: ["seismology"] }), make("c-2", { title: "Dark matter", author: { handle: "ravi" } })];
  expect(selectQueue(rows, q({ q: "core seismology" })).rows.map((p) => p.id)).toEqual(["c-1"]);
  expect(selectQueue(rows, q({ q: "RAVI" })).rows.map((p) => p.id)).toEqual(["c-2"]);
  expect(selectQueue(rows, q({ q: "nothing" })).total).toBe(0);
});

test("cuts pages and clamps a page past the end", () => {
  const rows = Array.from({ length: queuePageSize + 3 }, (_, i) => make(`c-${i}`));
  const last = selectQueue(rows, q({ page: 9 }));
  expect(last.page).toBe(2);
  expect(last.rows).toHaveLength(3);
  expect([last.from, last.to, last.total]).toEqual([queuePageSize + 1, queuePageSize + 3, queuePageSize + 3]);
});

test("reads the address and ignores bad values", () => {
  expect(parseQueueQuery(new URLSearchParams("q= core &sort=bounty&page=3"))).toEqual({ q: "core", sort: "bounty", page: 3 });
  expect(parseQueueQuery(new URLSearchParams("sort=zzz&page=-1"))).toEqual({ q: "", sort: "new", page: 1 });
});
