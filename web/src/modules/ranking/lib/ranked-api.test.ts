import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeApi, gql, json } from "@/shared/testing/render";
import type { RankedProblem } from "../types";
import { fetchAllRanked, poolsOf } from "./ranked-api";

afterEach(() => vi.unstubAllGlobals());

const row = (n: number): RankedProblem => ({
  id: `p-${n}`,
  kind: "listed",
  title: `Problem ${n}`,
  votes: 0,
  bountyCents: 0,
  answers: n % 7,
  createdAt: "2026-12-15T00:00:00.000Z",
  score: 1000 - n,
});
const rows = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => row(from + i));

/** A fake API whose RankedProblems answers by offset. */
function ranked(pages: Record<number, () => Response>) {
  return fakeApi({
    "GQL RankedProblems": (_init, variables) => {
      expect(variables).toMatchObject({ sort: "hot", limit: 1000 });
      const page = pages[Number(variables.offset ?? 0)];
      if (!page) throw new TypeError(`no page at ${String(variables.offset)}`);
      return page();
    },
  });
}
const page = (problems: RankedProblem[], total: number, offset: number) => () => gql({ rankedProblems: { problems, total, offset } });

describe("fetchAllRanked", () => {
  // The bug: the problems page read the first 200 of 373 rows, and every row past the 200th showed no answers.
  it("gets every row, the 201st and on included", async () => {
    const fetch = ranked({ 0: page(rows(0, 373), 373, 0) });
    vi.stubGlobal("fetch", fetch);
    const result = await fetchAllRanked("hot");
    expect(result.ok && result.data.problems.length).toBe(373);
    expect(result.ok && result.data.problems[300]).toEqual(row(300));
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("starts from a first page a page's own query already holds, and asks only for the rest", async () => {
    const fetch = ranked({ 2: page(rows(2, 3), 3, 2) });
    vi.stubGlobal("fetch", fetch);
    const result = await fetchAllRanked("hot", { problems: rows(0, 2), total: 3, offset: 0 });
    expect(result.ok && result.data.problems.map((p) => p.id)).toEqual(["p-0", "p-1", "p-2"]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("pages on from where the last page ended until it has the total, whatever the server's page size", async () => {
    const fetch = ranked({ 0: page(rows(0, 2), 5, 0), 2: page(rows(2, 4), 5, 2), 4: page(rows(4, 5), 5, 4) });
    vi.stubGlobal("fetch", fetch);
    const result = await fetchAllRanked("hot");
    expect(result.ok && result.data.problems.map((p) => p.id)).toEqual(["p-0", "p-1", "p-2", "p-3", "p-4"]);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("keeps a row once when the list was recomputed between two pages", async () => {
    vi.stubGlobal("fetch", ranked({ 0: page(rows(0, 2), 4, 0), 2: page([row(1), row(3)], 4, 2) }));
    const result = await fetchAllRanked("hot");
    expect(result.ok && result.data.problems.map((p) => p.id)).toEqual(["p-0", "p-1", "p-3"]);
  });

  it("stops at an empty page even if the total says there is more", async () => {
    const fetch = ranked({ 0: page(rows(0, 2), 9, 0), 2: page([], 9, 2) });
    vi.stubGlobal("fetch", fetch);
    const result = await fetchAllRanked("hot");
    expect(result.ok && result.data.problems.length).toBe(2);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("fails when a page fails, rather than show part of the numbers", async () => {
    vi.stubGlobal("fetch", ranked({ 0: page(rows(0, 2), 4, 0), 2: () => json(500, { errors: [{ message: "x", extensions: { code: "internal" } }] }) }));
    const result = await fetchAllRanked("hot");
    expect(result.ok).toBe(false);
  });
});

describe("poolsOf", () => {
  it("keeps only the problems with money", () => {
    expect(poolsOf([{ id: "a", bountyCents: 0 }, { id: "b", bountyCents: 500 }])).toEqual(new Map([["b", 500]]));
  });
});
