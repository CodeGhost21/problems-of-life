import { afterEach, describe, expect, it, vi } from "vitest";
import { apiUrl } from "@/shared/site";
import { fakeApi, json } from "@/shared/testing/render";
import { fetchRanked } from "./ranked-api";

afterEach(() => vi.unstubAllGlobals());

describe("fetchRanked", () => {
  it("reads one sort of the ranking from the public API", async () => {
    const fetch = fakeApi({ "GET /api/problems/ranked?sort=top&limit=50": () => json(200, { problems: [] }) });
    vi.stubGlobal("fetch", fetch);
    expect(await fetchRanked("top")).toEqual({ ok: true, data: { problems: [] } });
    expect(fetch.mock.calls[0][0]).toBe(apiUrl("/api/problems/ranked?sort=top&limit=50"));
  });

  it("asks for at most 200, the server's cap", async () => {
    const fetch = fakeApi({ "GET /api/problems/ranked?sort=hot&limit=200": () => json(200, { problems: [] }) });
    vi.stubGlobal("fetch", fetch);
    await fetchRanked("hot", 5000);
    expect(fetch.mock.calls[0][0]).toBe(apiUrl("/api/problems/ranked?sort=hot&limit=200"));
  });
});
