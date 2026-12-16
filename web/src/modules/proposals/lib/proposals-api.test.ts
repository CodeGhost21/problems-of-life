import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeApi, json } from "@/shared/testing/render";
import { fetchOwnProposedProblem, submitProposedProblem } from "./proposals-api";
import { isProposedId } from "../types";

afterEach(() => vi.unstubAllGlobals());

const problem = { id: "c-0123456789ab", title: "Why", body: "b", tags: [], author: { handle: "ravi" }, votes: 0, bountyCents: 0, createdAt: "2026-12-14T10:00:00.000Z", status: "approved" };

describe("fetchOwnProposedProblem", () => {
  it("asks with the cookie, on the site's origin, for the author's pending problem", async () => {
    const fetch = fakeApi({ "GET /api/problems/proposed/c-0123456789ab": () => json(200, { ...problem, status: "pending" }) });
    vi.stubGlobal("fetch", fetch);
    expect(await fetchOwnProposedProblem("c-0123456789ab")).toMatchObject({ ok: true, data: { status: "pending" } });
    expect(fetch.mock.calls[0][0]).toBe("/api/problems/proposed/c-0123456789ab");
    expect(fetch.mock.calls[0][1]?.credentials).toBe("include");
  });
});

describe("submitProposedProblem", () => {
  it("posts the problem with the cookie", async () => {
    const fetch = fakeApi({ "POST /api/problems": () => json(200, { id: "c-0123456789ab" }) });
    vi.stubGlobal("fetch", fetch);
    const body = { title: "A real title", body: "x".repeat(40), tags: ["physics"], modelReview: true };
    expect(await submitProposedProblem(body)).toEqual({ ok: true, data: { id: "c-0123456789ab" } });
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual(body);
  });
});

describe("isProposedId", () => {
  it("tells proposed problem ids from listed ids", () => {
    expect(isProposedId("c-0123456789ab")).toBe(true);
    expect(isProposedId("three-bodies")).toBe(false);
    expect(isProposedId("c-three")).toBe(false);
  });
});
