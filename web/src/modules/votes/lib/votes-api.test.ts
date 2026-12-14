import { afterEach, describe, expect, it, vi } from "vitest";
import { json } from "@/shared/testing/render";
import { castVote, fetchMyVotes } from "./votes-api";

afterEach(() => vi.unstubAllGlobals());

describe("castVote", () => {
  it("posts one vote with the cookie and returns the new count", async () => {
    const fetch = vi.fn().mockResolvedValue(json(200, { id: "three-bodies", votes: 4, voted: true }));
    vi.stubGlobal("fetch", fetch);
    expect(await castVote("problem", "three-bodies", true)).toEqual({ ok: true, data: { id: "three-bodies", votes: 4, voted: true } });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("/api/votes");
    expect(init.credentials).toBe("same-origin");
    expect(JSON.parse(init.body)).toEqual({ target: "problem", id: "three-bodies", up: true });
  });
});

describe("fetchMyVotes", () => {
  it("returns the ids this account voted for, as a set", async () => {
    const fetch = vi.fn().mockResolvedValue(json(200, { ids: ["a", "c-0123456789ab"] }));
    vi.stubGlobal("fetch", fetch);
    expect(await fetchMyVotes("problem")).toEqual(new Set(["a", "c-0123456789ab"]));
    expect(fetch.mock.calls[0][0]).toBe("/api/votes/mine?target=problem");
  });

  it("returns an empty set when signed out or the feature is off", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(401, { error: "unauthorized" })));
    expect(await fetchMyVotes("answer")).toEqual(new Set());
  });
});
