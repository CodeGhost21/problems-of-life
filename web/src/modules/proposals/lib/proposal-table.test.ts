import { expect, test } from "vitest";
import { parseQueueQuery, queuePage } from "./proposal-table";

const row = (id: string) => ({ id, title: id, author: { handle: "a" }, votes: 0, bountyCents: 0, createdAt: "2026-01-01T00:00:00.000Z" });

test("reads the query from the address, and falls back on anything unknown", () => {
  expect(parseQueueQuery(new URLSearchParams("q= core &sort=bounty&page=3"))).toEqual({ q: "core", tag: "all", sort: "bounty", page: 3 });
  expect(parseQueueQuery(new URLSearchParams("sort=zzz&page=-1"))).toEqual({ q: "", tag: "all", sort: "new", page: 1 });
  expect(parseQueueQuery(new URLSearchParams("tag=optics")).tag).toBe("optics");
});

test("words the server's page: the range it covers, and every tag after all", () => {
  const page = queuePage({ rows: [row("c-1"), row("c-2")], total: 12, page: 2, pages: 2, anyTag: 30, tags: [{ tag: "optics", count: 12 }] }, 10);
  expect(page).toMatchObject({ total: 12, page: 2, pages: 2, from: 11, to: 12 });
  expect(page.rows.map((r) => r.id)).toEqual(["c-1", "c-2"]);
  expect(page.tags).toEqual([{ value: "all", count: 30 }, { value: "optics", count: 12 }]);
});

test("an empty page covers nothing, and null lists are empty", () => {
  expect(queuePage({ rows: null, total: 0, page: 1, pages: 1, anyTag: 0, tags: null })).toMatchObject({ rows: [], from: 0, to: 0, tags: [{ value: "all", count: 0 }] });
});
