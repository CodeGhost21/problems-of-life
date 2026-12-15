import { afterEach, describe, expect, it, vi } from "vitest";
import { apiUrl } from "@/shared/site";
import { fakeApi, json } from "@/shared/testing/render";
import type { RankedProblem } from "../types";
import { fetchAllRanked, fetchRanked } from "./ranked-api";

afterEach(() => vi.unstubAllGlobals());

const row = (n: number): RankedProblem => ({
  id: `p-${n}`,
  kind: "repo",
  title: `Problem ${n}`,
  votes: 0,
  bountyCents: 0,
  answers: n % 7,
  createdAt: "2026-12-15T00:00:00.000Z",
  score: 1000 - n,
});
const rows = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => row(from + i));
const ranked = (offset: number) => `GET /api/problems/ranked?sort=hot&limit=1000&offset=${offset}`;

describe("fetchRanked", () => {
  it("reads one sort of the ranking from the public API", async () => {
    const fetch = fakeApi({ "GET /api/problems/ranked?sort=top&limit=50": () => json(200, { problems: [] }) });
    vi.stubGlobal("fetch", fetch);
    expect(await fetchRanked("top")).toEqual({ ok: true, data: { problems: [] } });
    expect(fetch.mock.calls[0][0]).toBe(apiUrl("/api/problems/ranked?sort=top&limit=50"));
  });

  it("asks for at most 1000, the server's cap", async () => {
    const fetch = fakeApi({ "GET /api/problems/ranked?sort=hot&limit=1000": () => json(200, { problems: [] }) });
    vi.stubGlobal("fetch", fetch);
    await fetchRanked("hot", 5000);
    expect(fetch.mock.calls[0][0]).toBe(apiUrl("/api/problems/ranked?sort=hot&limit=1000"));
  });
});

describe("fetchAllRanked", () => {
  // The bug: the problems page read the first 200 of 373 rows, and every row past the 200th showed no answers.
  it("gets every row, the 201st and on included", async () => {
    const fetch = fakeApi({ [ranked(0)]: () => json(200, { problems: rows(0, 373), total: 373, offset: 0 }) });
    vi.stubGlobal("fetch", fetch);
    const result = await fetchAllRanked("hot");
    expect(result.ok && result.data.problems.length).toBe(373);
    expect(result.ok && result.data.problems[300]).toEqual(row(300));
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("pages on from where the last page ended until it has the total, whatever the server's page size", async () => {
    const fetch = fakeApi({
      [ranked(0)]: () => json(200, { problems: rows(0, 2), total: 5, offset: 0 }),
      [ranked(2)]: () => json(200, { problems: rows(2, 4), total: 5, offset: 2 }),
      [ranked(4)]: () => json(200, { problems: rows(4, 5), total: 5, offset: 4 }),
    });
    vi.stubGlobal("fetch", fetch);
    const result = await fetchAllRanked("hot");
    expect(result.ok && result.data.problems.map((p) => p.id)).toEqual(["p-0", "p-1", "p-2", "p-3", "p-4"]);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("keeps a row once when the list was recomputed between two pages", async () => {
    vi.stubGlobal(
      "fetch",
      fakeApi({
        [ranked(0)]: () => json(200, { problems: rows(0, 2), total: 4, offset: 0 }),
        [ranked(2)]: () => json(200, { problems: [row(1), row(3)], total: 4, offset: 2 }),
      }),
    );
    const result = await fetchAllRanked("hot");
    expect(result.ok && result.data.problems.map((p) => p.id)).toEqual(["p-0", "p-1", "p-3"]);
  });

  it("takes a server older than paging at its one page", async () => {
    const fetch = fakeApi({ [ranked(0)]: () => json(200, { problems: rows(0, 200) }) });
    vi.stubGlobal("fetch", fetch);
    const result = await fetchAllRanked("hot");
    expect(result.ok && result.data.problems.length).toBe(200);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("stops at an empty page even if the total says there is more", async () => {
    const fetch = fakeApi({
      [ranked(0)]: () => json(200, { problems: rows(0, 2), total: 9, offset: 0 }),
      [ranked(2)]: () => json(200, { problems: [], total: 9, offset: 2 }),
    });
    vi.stubGlobal("fetch", fetch);
    const result = await fetchAllRanked("hot");
    expect(result.ok && result.data.problems.length).toBe(2);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("fails when a page fails, rather than show part of the numbers", async () => {
    vi.stubGlobal(
      "fetch",
      fakeApi({
        [ranked(0)]: () => json(200, { problems: rows(0, 2), total: 4, offset: 0 }),
        [ranked(2)]: () => json(500, { error: "internal", message: "Something went wrong." }),
      }),
    );
    const result = await fetchAllRanked("hot");
    expect(result.ok).toBe(false);
  });
});
