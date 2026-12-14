// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { click, fakeApi, json, render, settle } from "@/shared/testing/render";
import { AnswersLive } from "./AnswersLive";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const answers = {
  problem: "p",
  state: "open",
  firstProof: null,
  counts: { sent: 2, waiting: 0, proved: 1 },
  answers: [
    { seq: 7, handle: "ravi", receivedAt: "2026-12-14T10:00:00.000Z", status: "proved", credit: "first_proof", provisional: false, votes: 5 },
    { seq: 9, handle: "ana", receivedAt: "2026-12-14T11:00:00.000Z", status: "not_proved", credit: null, provisional: false },
  ],
};

describe("AnswersLive", () => {
  it("shows each answer's votes with an upvote, voting by the receipt number", async () => {
    const fetch = fakeApi({
      "GET /api/problems/p/answers?limit=50": () => json(200, answers),
      "POST /api/votes": () => json(200, { id: "7", votes: 6, voted: true }),
    });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(
      <table><AnswersLive problemId="p" copy={en.answersLive} votesCopy={en.votes} locale="en" loginHref="/en/login" /></table>,
    );
    await settle();
    const buttons = [...container.querySelectorAll("button[aria-pressed]")];
    expect(buttons.map((b) => b.textContent)).toEqual([`${en.votes.up}5`, `${en.votes.up}0`]);
    await click(buttons[0]);
    await settle();
    const vote = fetch.mock.calls.find((c) => c[1]?.method === "POST");
    expect(JSON.parse(String(vote?.[1]?.body))).toEqual({ target: "answer", id: "7", up: true });
  });

  it("shows proved answers first, then by votes, though the API sends newest first", async () => {
    vi.stubGlobal("fetch", fakeApi({
      "GET /api/problems/p/answers?limit=50": () => json(200, { ...answers, answers: [
        { seq: 9, handle: "ana", receivedAt: "2026-12-14T11:00:00.000Z", status: "not_proved", credit: null, provisional: false, votes: 8 },
        { seq: 7, handle: "ravi", receivedAt: "2026-12-14T10:00:00.000Z", status: "proved", credit: "first_proof", provisional: false, votes: 0 },
      ] }),
    }));
    const { container } = await render(
      <table><AnswersLive problemId="p" copy={en.answersLive} votesCopy={en.votes} locale="en" loginHref="/en/login" /></table>,
    );
    await settle();
    expect([...container.querySelectorAll("tbody tr")].map((tr) => tr.textContent?.match(/#\d+/)?.[0])).toEqual(["#7", "#9"]);
  });
});
