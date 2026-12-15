// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { fakeApi, gql, neverAnswers, render, settle } from "@/shared/testing/render";
import { ProblemVote } from "./ProblemVote";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const votes = (_init: unknown, variables: Record<string, unknown>) =>
  variables.id === "escape-for-good"
    ? gql({ catalogItem: { id: "escape-for-good", votes: 4 } })
    : gql({ catalogItem: null }, [[["catalogItem"], "unknown_problem"]]);

describe("ProblemVote", () => {
  it("shows the problem's upvote with its count", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GQL ProblemVotes": votes }));
    const { container } = await render(<ProblemVote id="escape-for-good" copy={en.votes} loginHref="/login" />);
    await settle();
    expect(container.querySelector("button[aria-pressed]")?.textContent).toBe(`${en.votes.up}4`);
  });

  it("shows nothing when the problem is unknown, or the API is down", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GQL ProblemVotes": votes }));
    const absent = await render(<ProblemVote id="other" copy={en.votes} loginHref="/login" />);
    await settle();
    expect(absent.container.innerHTML).toBe("");
    vi.stubGlobal("fetch", fakeApi({}));
    const down = await render(<ProblemVote id="escape-for-good" copy={en.votes} loginHref="/login" />);
    await settle();
    expect(down.container.innerHTML).toBe("");
  });
});

describe("ProblemVote while it loads", () => {
  it("holds the button's place with a skeleton of its size, so the title beside it does not move", async () => {
    vi.stubGlobal("fetch", neverAnswers());
    const { container } = await render(<ProblemVote id="escape-for-good" copy={en.votes} loginHref="/login" />);
    const block = container.querySelector("[data-slot=skeleton]");
    expect(block?.className).toContain("size-11");
    expect(container.querySelector("button")).toBeNull();
  });
});
