import { describe, expect, it, vi } from "vitest";
import { createClient, errorAt, stableJson, statusOf } from "./client";
import type { Operation } from "./operation";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const Op: Operation<{ problem: { id: string } | null }, { id: string; limit?: number }> = { id: "a".repeat(64), name: "Thing" };

function client(handler: (url: URL, init?: RequestInit) => Response | Promise<Response>, texts?: Record<string, string>) {
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => handler(new URL(String(input), "http://site.test"), init));
  return { fetch, c: createClient({ fetch: fetch as unknown as typeof globalThis.fetch, endpoint: () => "http://api.test/api/graphql", texts: texts && (async () => texts) }) };
}

describe("graphql client", () => {
  it("sends a GET with only the id, the operation name and sorted variables", async () => {
    const { fetch, c } = client(() => json(200, { data: { problem: { id: "p" } } }));
    const result = await c.request(Op, { limit: 5, id: "p" });
    expect(result).toEqual({ ok: true, data: { problem: { id: "p" } }, errors: [] });
    const [url, init] = fetch.mock.calls[0];
    const sent = new URL(String(url));
    expect(init?.method ?? "GET").toBe("GET");
    expect(sent.pathname).toBe("/api/graphql");
    expect(sent.searchParams.get("id")).toBe(Op.id);
    expect(sent.searchParams.get("operationName")).toBe("Thing");
    expect(sent.searchParams.get("variables")).toBe('{"id":"p","limit":5}');
    expect(sent.searchParams.has("query")).toBe(false);
  });

  it("leaves variables out when there are none", async () => {
    const { fetch, c } = client(() => json(200, { data: { problem: null } }));
    await c.request(Op);
    expect(new URL(String(fetch.mock.calls[0][0])).searchParams.has("variables")).toBe(false);
  });

  it("shares one request between callers asking the same thing at once, and keeps the answer", async () => {
    const { fetch, c } = client(() => json(200, { data: { problem: { id: "p" } } }));
    const [a, b] = await Promise.all([c.request(Op, { id: "p" }), c.request(Op, { id: "p" })]);
    expect(a).toBe(b);
    await c.request(Op, { id: "p" });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(c.peek(Op, { id: "p" })).toEqual(a);
    await c.request(Op, { id: "q" });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("asks again when fresh, and after the answer is too old", async () => {
    vi.useFakeTimers();
    try {
      const { fetch, c } = client(() => json(200, { data: { problem: { id: "p" } } }));
      await c.request(Op, { id: "p" }, { ttl: 1000 });
      await c.request(Op, { id: "p" }, { fresh: true });
      expect(fetch).toHaveBeenCalledTimes(2);
      vi.advanceTimersByTime(60_001);
      await c.request(Op, { id: "p" });
      expect(fetch).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it("never keeps a failure", async () => {
    let n = 0;
    const { fetch, c } = client(() => (n++ ? json(200, { data: { problem: { id: "p" } } }) : json(500, { errors: [{ message: "boom", extensions: { code: "internal" } }] })));
    expect((await c.request(Op, { id: "p" })).ok).toBe(false);
    expect(c.peek(Op, { id: "p" })).toBeUndefined();
    expect((await c.request(Op, { id: "p" })).ok).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("serves a primed answer without asking", async () => {
    const { fetch, c } = client(() => json(200, { data: { problem: null } }));
    c.prime(Op, { id: "p" }, { problem: { id: "p" } });
    expect(await c.request(Op, { id: "p" })).toEqual({ ok: true, data: { problem: { id: "p" } }, errors: [] });
    expect(fetch).not.toHaveBeenCalled();
  });

  describe("errors", () => {
    it("maps a field error to the REST error, keeping the data that came back", async () => {
      const { c } = client(() =>
        json(200, { data: { problem: null }, errors: [{ message: "no such problem", path: ["problem"], extensions: { code: "unknown_problem" } }] }),
      );
      const result = await c.request(Op, { id: "x" });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data).toEqual({ problem: null });
      expect(errorAt(result.errors, "problem")).toEqual({ kind: "http", status: 404, code: "unknown_problem", message: "no such problem" });
      expect(errorAt(result.errors, "other")).toBeNull();
    });

    it("maps not_configured to off and unauthorized to its own kind", async () => {
      const { c } = client(() =>
        json(200, {
          data: { problem: null },
          errors: [
            { message: "off", path: ["problem", "bounty"], extensions: { code: "not_configured" } },
            { message: "who", path: ["me"], extensions: { code: "unauthorized" } },
          ],
        }),
      );
      const result = await c.request(Op, { id: "x" });
      if (!result.ok) throw new Error("expected data");
      expect(errorAt(result.errors, "problem", "bounty")).toEqual({ kind: "not_configured" });
      expect(errorAt(result.errors, "me")).toEqual({ kind: "unauthorized" });
    });

    it("fails the whole request on a request-level 400, with its code", async () => {
      const { c } = client(() => json(400, { errors: [{ message: "too complex", extensions: { code: "too_complex" } }] }));
      expect(await c.request(Op, { id: "x" })).toEqual({ ok: false, error: { kind: "http", status: 400, code: "too_complex", message: "too complex" } });
    });

    it("fails when data is null", async () => {
      const { c } = client(() => json(200, { data: null, errors: [{ message: "bad", extensions: { code: "bad_request" } }] }));
      expect(await c.request(Op, { id: "x" })).toEqual({ ok: false, error: { kind: "http", status: 400, code: "bad_request", message: "bad" } });
    });

    it("reads a REST-shaped error in front of the resolver, with Retry-After", async () => {
      const { c } = client(() => new Response(JSON.stringify({ error: "rate_limited", message: "slow down" }), { status: 429, headers: { "retry-after": "7" } }));
      expect(await c.request(Op, { id: "x" })).toEqual({ ok: false, error: { kind: "http", status: 429, code: "rate_limited", message: "slow down", retryAfter: 7 } });
    });

    it("says network when the request cannot be made", async () => {
      const { c } = client(() => {
        throw new TypeError("offline");
      });
      expect(await c.request(Op, { id: "x" })).toEqual({ ok: false, error: { kind: "network" } });
    });

    it("gives REST's statuses for the codes pages check", () => {
      expect(statusOf("not_found")).toBe(404);
      expect(statusOf("unknown_problem")).toBe(404);
      expect(statusOf("program_not_found")).toBe(404);
      expect(statusOf("bad_request")).toBe(400);
      expect(statusOf("internal")).toBe(500);
    });
  });

  describe("the development fallback", () => {
    const notPersisted = () => json(400, { errors: [{ message: "PersistedQueryNotFound", extensions: { code: "persisted_query_not_found" } }] });

    it("posts the query text once when the server does not know the id", async () => {
      const { fetch, c } = client((url, init) => (init?.method === "POST" ? json(200, { data: { problem: { id: "p" } } }) : notPersisted()), { [Op.id]: "query Thing { x }" });
      const result = await c.request(Op, { id: "p" });
      expect(result.ok).toBe(true);
      expect(fetch).toHaveBeenCalledTimes(2);
      const body = JSON.parse(String(fetch.mock.calls[1][1]?.body));
      expect(body).toEqual({ query: "query Thing { x }", operationName: "Thing", variables: { id: "p" }, extensions: { persistedQuery: { version: 1, sha256Hash: Op.id } } });
    });

    it("never sends text in production: an unknown id is an error", async () => {
      const { fetch, c } = client(() => notPersisted());
      const result = await c.request(Op, { id: "p" });
      expect(result).toEqual({ ok: false, error: { kind: "http", status: 400, code: "persisted_query_not_found", message: "Thing" } });
      expect(fetch).toHaveBeenCalledTimes(1);
    });
  });

  it("writes variables the same way whatever their key order", () => {
    expect(stableJson({ b: 1, a: { d: [1, { f: 2, e: 3 }], c: undefined } })).toBe('{"a":{"d":[1,{"e":3,"f":2}]},"b":1}');
  });
});
