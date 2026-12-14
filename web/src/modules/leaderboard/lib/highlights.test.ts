import { afterEach, describe, expect, it, vi } from "vitest";
import { apiUrl } from "@/shared/site";
import { fakeApi, json } from "@/shared/testing/render";
import { boosted, fetchHighlights } from "./highlights";

afterEach(() => vi.unstubAllGlobals());

describe("highlights", () => {
  it("reads the public highlights from the API", async () => {
    const fetch = fakeApi({ "GET /api/highlights": () => json(200, { totals: {} }) });
    vi.stubGlobal("fetch", fetch);
    expect(await fetchHighlights()).toEqual({ ok: true, data: { totals: {} } });
    expect(fetch.mock.calls[0][0]).toBe(apiUrl("/api/highlights"));
  });

  it("multiplies points by a boost, to one decimal as the server does", () => {
    expect(boosted(100, 1.5)).toBe(150);
    expect(boosted(33, 1.5)).toBe(49.5);
    expect(boosted(10.1, 3)).toBe(30.3);
  });
});
