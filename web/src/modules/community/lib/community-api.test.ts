import { afterEach, describe, expect, it, vi } from "vitest";
import { apiUrl } from "@/shared/site";
import { fakeApi, json } from "@/shared/testing/render";
import { fetchCommunityProblem, submitCommunityProblem } from "./community-api";
import { isCommunityId } from "../types";

afterEach(() => vi.unstubAllGlobals());

const problem = { id: "c-0123456789ab", title: "Why", body: "b", tags: [], author: { handle: "ravi" }, votes: 0, bountyCents: 0, createdAt: "2026-12-14T10:00:00.000Z", status: "approved" };

describe("fetchCommunityProblem", () => {
  it("reads an approved problem from the public API", async () => {
    const fetch = fakeApi({ "GET /api/community/problems/c-0123456789ab": () => json(200, problem) });
    vi.stubGlobal("fetch", fetch);
    expect(await fetchCommunityProblem("c-0123456789ab")).toEqual({ ok: true, data: problem });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe(apiUrl("/api/community/problems/c-0123456789ab"));
  });

  it("asks again with the cookie when the public read finds nothing, for the author's pending one", async () => {
    let calls = 0;
    const fetch = fakeApi({ "GET /api/community/problems/c-0123456789ab": () => (++calls === 1 ? json(404, { error: "not_found" }) : json(200, { ...problem, status: "pending" })) });
    vi.stubGlobal("fetch", fetch);
    expect(await fetchCommunityProblem("c-0123456789ab")).toMatchObject({ ok: true, data: { status: "pending" } });
    expect(fetch.mock.calls[1][0]).toBe("/api/community/problems/c-0123456789ab");
    expect(fetch.mock.calls[1][1]?.credentials).toBe("same-origin");
  });
});

describe("submitCommunityProblem", () => {
  it("posts the problem with the cookie", async () => {
    const fetch = fakeApi({ "POST /api/community/problems": () => json(200, { id: "c-0123456789ab" }) });
    vi.stubGlobal("fetch", fetch);
    const body = { title: "A real title", body: "x".repeat(40), tags: ["physics"] };
    expect(await submitCommunityProblem(body)).toEqual({ ok: true, data: { id: "c-0123456789ab" } });
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual(body);
  });
});

describe("isCommunityId", () => {
  it("tells community ids from repo ids", () => {
    expect(isCommunityId("c-0123456789ab")).toBe(true);
    expect(isCommunityId("three-bodies")).toBe(false);
    expect(isCommunityId("c-three")).toBe(false);
  });
});
