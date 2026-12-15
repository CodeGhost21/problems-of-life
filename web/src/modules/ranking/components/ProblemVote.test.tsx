// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { fakeApi, json, neverAnswers, render, settle } from "@/shared/testing/render";
import { ProblemVote } from "./ProblemVote";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const top = { problems: [{ id: "escape-for-good", kind: "repo", title: "t", votes: 4, bountyCents: 0, answers: 1, createdAt: "2026-12-11T10:00:00.000Z", score: 1 }] };

describe("ProblemVote", () => {
  it("shows the problem's upvote with its count from the ranking", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GET /api/problems/ranked?sort=top&limit=50": () => json(200, top) }));
    const { container } = await render(<ProblemVote id="escape-for-good" copy={en.votes} loginHref="/en/login" />);
    await settle();
    expect(container.querySelector("button[aria-pressed]")?.textContent).toBe(`${en.votes.up}4`);
  });

  it("shows nothing when the problem is not in the ranking, votes are off, or the API is down", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GET /api/problems/ranked?sort=top&limit=50": () => json(200, top) }));
    const absent = await render(<ProblemVote id="other" copy={en.votes} loginHref="/en/login" />);
    await settle();
    expect(absent.container.innerHTML).toBe("");
    vi.stubGlobal("fetch", fakeApi({}));
    const down = await render(<ProblemVote id="escape-for-good" copy={en.votes} loginHref="/en/login" />);
    await settle();
    expect(down.container.innerHTML).toBe("");
  });
});

describe("ProblemVote while it loads", () => {
  it("holds the button's place with a skeleton of its size, so the title beside it does not move", async () => {
    vi.stubGlobal("fetch", neverAnswers());
    const { container } = await render(<ProblemVote id="escape-for-good" copy={en.votes} loginHref="/en/login" />);
    const block = container.querySelector("[data-slot=skeleton]");
    expect(block?.className).toContain("size-11");
    expect(container.querySelector("button")).toBeNull();
  });
});
