import { expect, test } from "vitest";
import { approvedOnly, parseQueueQuery, queueTags, readAllApproved, selectQueue, queuePageSize } from "./community-table";
import type { CommunityProblemSummary } from "../types";

const make = (id: string, over: Partial<CommunityProblemSummary> = {}): CommunityProblemSummary =>
  ({ id, title: id, tags: [], author: { handle: "a" }, votes: 0, bountyCents: 0, createdAt: "2026-01-01", status: "approved", ...over });
const q = (over = {}) => ({ q: "", tag: "all", sort: "new" as const, page: 1, ...over });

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
  expect(parseQueueQuery(new URLSearchParams("q= core &sort=bounty&page=3"))).toEqual({ q: "core", tag: "all", sort: "bounty", page: 3 });
  expect(parseQueueQuery(new URLSearchParams("sort=zzz&page=-1"))).toEqual({ q: "", tag: "all", sort: "new", page: 1 });
});

test("reads page after page until the queue is exhausted", async () => {
  const rows = Array.from({ length: 450 }, (_, i) => make(`c-${i}`));
  const reads: number[] = [];
  const result = await readAllApproved(async (offset, limit) => {
    reads.push(offset);
    return { ok: true as const, data: { problems: rows.slice(offset, offset + limit), total: rows.length } };
  });
  expect(result.ok).toBe(true);
  expect(result.ok && result.data).toHaveLength(450);
  expect(reads).toEqual([0, 200, 400]);
});

test("stops when a server ignores offset, instead of looping for ever", async () => {
  // What production answered before the API learned to page: the same first 200 rows every time.
  const rows = Array.from({ length: 200 }, (_, i) => make(`c-${i}`));
  let reads = 0;
  const result = await readAllApproved(async () => {
    reads += 1;
    return { ok: true as const, data: { problems: rows } };
  });
  expect(reads).toBe(2); // the second read brings nothing new, so it stops there
  expect(result.ok && result.data).toHaveLength(200);
});

test("reports a failed read rather than passing off a short queue as the whole one", async () => {
  const rows = Array.from({ length: 200 }, (_, i) => make(`c-${i}`));
  // The first page arrives and the second fails: 200 of 400 is not the queue, so this is an error.
  const late = await readAllApproved(async (offset) =>
    offset === 0 ? { ok: true as const, data: { problems: rows, total: 400 } } : { ok: false as const, error: { kind: "network" as const } },
  );
  expect(late).toEqual({ ok: false, error: { kind: "network" } });
  expect(await readAllApproved(async () => ({ ok: false as const, error: { kind: "network" as const } }))).toEqual({ ok: false, error: { kind: "network" } });
});

test("drops statements that are not approved, however many pages they came on", async () => {
  const result = await readAllApproved(async () => ({
    ok: true as const,
    data: { problems: [make("c-1"), make("c-2", { status: "pending" })], total: 2 },
  }));
  expect(result.ok && result.data.map((p) => p.id)).toEqual(["c-1"]);
});

test("filters by one tag and counts what each tag would leave", () => {
  const rows = [make("c-1", { tags: ["optics", "lasers"] }), make("c-2", { tags: ["optics"] }), make("c-3", { tags: ["seismology"] })];
  expect(selectQueue(rows, q({ tag: "optics" })).rows.map((p) => p.id).sort()).toEqual(["c-1", "c-2"]);
  expect(queueTags(rows, q({ tag: "seismology" }))).toEqual([
    { value: "all", count: 3 },
    { value: "optics", count: 2 },
    { value: "lasers", count: 1 },
    { value: "seismology", count: 1 },
  ]);
  // The search narrows the counts too.
  expect(queueTags(rows, q({ q: "c-3" })).map((t) => t.value)).toEqual(["all", "seismology"]);
  expect(parseQueueQuery(new URLSearchParams("tag=optics")).tag).toBe("optics");
});
