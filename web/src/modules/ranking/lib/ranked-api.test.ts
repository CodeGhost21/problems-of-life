import { afterEach, describe, expect, it, vi } from "vitest";
import { apiUrl } from "@/shared/site";
import { fakeApi, json } from "@/shared/testing/render";
import { fetchRanked, parseRankSort } from "./ranked-api";

afterEach(() => vi.unstubAllGlobals());

describe("fetchRanked", () => {
  it("reads one sort of the ranking from the public API", async () => {
    const fetch = fakeApi({ "GET /api/problems/ranked?sort=top&limit=50": () => json(200, { problems: [] }) });
    vi.stubGlobal("fetch", fetch);
    expect(await fetchRanked("top")).toEqual({ ok: true, data: { problems: [] } });
    expect(fetch.mock.calls[0][0]).toBe(apiUrl("/api/problems/ranked?sort=top&limit=50"));
  });
});

describe("parseRankSort", () => {
  it("reads ?rank= and falls back to hot", () => {
    expect(parseRankSort("bounty")).toBe("bounty");
    expect(parseRankSort("new")).toBe("new");
    expect(parseRankSort(null)).toBe("hot");
    expect(parseRankSort("cheapest")).toBe("hot");
  });
});
