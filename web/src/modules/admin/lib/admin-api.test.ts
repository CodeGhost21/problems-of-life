import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeApi, json } from "@/shared/testing/render";
import { fetchPendingProblems, fetchQueuedPayouts } from "./admin-api";

afterEach(() => vi.unstubAllGlobals());

describe("admin lists", () => {
  it("read a bare array or a wrapped one, with the cookie", async () => {
    const fetch = fakeApi({
      "GET /api/community/problems?status=pending": () => json(200, [{ id: "c-1" }]),
      "GET /api/admin/payouts?status=queued": () => json(200, { payouts: [{ id: "po1" }] }),
    });
    vi.stubGlobal("fetch", fetch);
    expect(await fetchPendingProblems()).toEqual({ ok: true, data: [{ id: "c-1" }] });
    expect(await fetchQueuedPayouts()).toEqual({ ok: true, data: [{ id: "po1" }] });
    expect(fetch.mock.calls.every((c) => c[1]?.credentials === "same-origin")).toBe(true);
  });
});
