import { afterEach, describe, expect, it, vi } from "vitest";
import { apiUrl } from "@/shared/site";
import { getPublic, getSession, postSession } from "./api";

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

afterEach(() => vi.unstubAllGlobals());

describe("getPublic", () => {
  it("reads a public route through apiUrl, without the cookie", async () => {
    const fetch = vi.fn().mockResolvedValue(json(200, { sponsors: [] }));
    vi.stubGlobal("fetch", fetch);
    const result = await getPublic<{ sponsors: unknown[] }>("/api/sponsors");
    expect(result).toEqual({ ok: true, data: { sponsors: [] } });
    expect(fetch).toHaveBeenCalledWith(apiUrl("/api/sponsors"), { cache: "no-store" });
  });

  it("calls a 503 not_configured feature off, so the caller can hide it", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(503, { error: "not_configured", message: "off" })));
    expect(await getPublic("/api/stats")).toEqual({ ok: false, error: { kind: "not_configured" } });
  });

  it("calls a failed request a network error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    expect(await getPublic("/api/stats")).toEqual({ ok: false, error: { kind: "network" } });
  });

  it("keeps the server's code and message for any other error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(404, { error: "not_found", message: "No such problem." })));
    expect(await getPublic("/api/community/problems/c-1")).toEqual({
      ok: false,
      error: { kind: "http", status: 404, code: "not_found", message: "No such problem." },
    });
  });

  it("copes with an error that is not JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>bad gateway</html>", { status: 502 })));
    expect(await getPublic("/api/stats")).toEqual({ ok: false, error: { kind: "http", status: 502, code: "", message: "" } });
  });
});

describe("getSession", () => {
  it("reads a session route through the API origin, with the cookie", async () => {
    const fetch = vi.fn().mockResolvedValue(json(200, { ids: ["a"] }));
    vi.stubGlobal("fetch", fetch);
    expect(await getSession("/api/votes/mine?target=problem")).toEqual({ ok: true, data: { ids: ["a"] } });
    expect(fetch).toHaveBeenCalledWith(apiUrl("/api/votes/mine?target=problem"), { cache: "no-store", credentials: "include" });
  });

  it("calls a 401 unauthorized", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(401, { error: "unauthorized", message: "Sign in." })));
    expect(await getSession("/api/wallets/mine")).toEqual({ ok: false, error: { kind: "unauthorized" } });
  });
});

describe("postSession", () => {
  it("posts JSON through the API origin, with the cookie", async () => {
    const fetch = vi.fn().mockResolvedValue(json(200, { url: "https://checkout.stripe.com/x" }));
    vi.stubGlobal("fetch", fetch);
    const result = await postSession("/api/bounties/checkout", { problemId: "p", amountCents: 500 });
    expect(result).toEqual({ ok: true, data: { url: "https://checkout.stripe.com/x" } });
    expect(fetch).toHaveBeenCalledWith(apiUrl("/api/bounties/checkout"), {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ problemId: "p", amountCents: 500 }),
    });
  });

  it("passes on Retry-After from a 429, in seconds", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(429, { error: "rate_limited", message: "Slow down." }, { "retry-after": "120" })));
    expect(await postSession("/api/community/problems", {})).toEqual({
      ok: false,
      error: { kind: "http", status: 429, code: "rate_limited", message: "Slow down.", retryAfter: 120 },
    });
  });
});
