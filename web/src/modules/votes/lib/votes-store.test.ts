// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { useVotesStore } from "./votes-store";

afterEach(() => {
  useVotesStore.getState().clear();
  localStorage.clear();
});

describe("the votes store", () => {
  it("keeps one account's votes, and starts afresh when another account signs in", () => {
    const store = useVotesStore.getState();
    store.load(1, "problem", ["a", "b"]);
    store.load(1, "answer", ["7"]);
    expect(useVotesStore.getState().mine).toEqual({ problem: ["a", "b"], answer: ["7"] });
    store.load(2, "problem", ["c"]);
    expect(useVotesStore.getState()).toMatchObject({ owner: 2, mine: { problem: ["c"], answer: [] } });
  });

  it("stores whose votes they are and which, but not this visit's counts", () => {
    const store = useVotesStore.getState();
    store.load(1, "problem", []);
    store.set("problem", "a", { votes: 5, voted: true });
    const saved = JSON.parse(localStorage.getItem("pol:votes")!);
    expect(saved.version).toBe(1);
    expect(saved.state).toEqual({ owner: 1, mine: { problem: ["a"], answer: [] } });
  });

  it("takes a vote back out of the list, and forgets everything on sign-out", () => {
    const store = useVotesStore.getState();
    store.load(1, "problem", ["a"]);
    store.set("problem", "a", { votes: 4, voted: false });
    expect(useVotesStore.getState().mine.problem).toEqual([]);
    store.clear();
    expect(useVotesStore.getState()).toMatchObject({ owner: null, live: {} });
  });
});
