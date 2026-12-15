// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { click, fakeApi, gql, json, loadingView, neverAnswers, render, settle } from "@/shared/testing/render";
import { AnswersLive } from "./AnswersLive";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

/** GraphQL ProblemAnswers, by the `before` cursor (none: the newest page). */
const pages = (byBefore: Record<string, unknown>) => ({
  "GQL ProblemAnswers": (_init: unknown, variables: Record<string, unknown>) => {
    expect(variables).toMatchObject({ id: "p", limit: 50 });
    return gql({ problemAnswers: byBefore[String(variables.before ?? "")] });
  },
});

const answers = {
  problem: "p",
  state: "open",
  firstProof: null,
  counts: { sent: 2, waiting: 0, proved: 1 },
  answers: [
    { seq: 7, handle: "ravi", receivedAt: "2026-12-14T10:00:00.000Z", status: "proved", credit: "first_proof", provisional: false, votes: 5 },
      { seq: 9, handle: "ana", receivedAt: "2026-12-14T11:00:00.000Z", status: "not_proved", credit: null, provisional: false, votes: 0 },
  ],
  nextBefore: null,
};

describe("AnswersLive", () => {
  it("shows each answer's votes with an upvote, voting by the receipt number", async () => {
    const fetch = fakeApi({
      ...pages({ "": answers }),
      "POST /api/votes": () => json(200, { id: "7", votes: 6, voted: true }),
    });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(
      <table><AnswersLive problemId="p" copy={en.answersLive} votesCopy={en.votes} locale="en" loginHref="/login" profileHref={(h) => `/u/${h}`} olderLabel={en.problem.answers.older} /></table>,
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
      ...pages({ "": { ...answers, answers: [
        { seq: 9, handle: "ana", receivedAt: "2026-12-14T11:00:00.000Z", status: "not_proved", credit: null, provisional: false, votes: 8 },
        { seq: 7, handle: "ravi", receivedAt: "2026-12-14T10:00:00.000Z", status: "proved", credit: "first_proof", provisional: false, votes: 0 },
      ] } }),
    }));
    const { container } = await render(
      <table><AnswersLive problemId="p" copy={en.answersLive} votesCopy={en.votes} locale="en" loginHref="/login" profileHref={(h) => `/u/${h}`} olderLabel={en.problem.answers.older} /></table>,
    );
    await settle();
    expect([...container.querySelectorAll("tbody tr")].map((tr) => tr.textContent?.match(/#\d+/)?.[0])).toEqual(["#7", "#9"]);
  });

  it("links each handle to its profile, and loads older answers a page at a time", async () => {
    const row = (seq: number) => ({ seq, handle: `h${seq}`, receivedAt: "2026-12-14T10:00:00.000Z", status: "not_proved", credit: null, provisional: false, votes: 0 });
    const fetch = fakeApi({
      ...pages({
        "": { ...answers, answers: [row(90)], nextBefore: 90 },
        "90": { ...answers, answers: [row(40)], nextBefore: 40 },
        "40": { ...answers, answers: [row(3)], nextBefore: null },
      }),
    });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(
      <table><AnswersLive problemId="p" copy={en.answersLive} votesCopy={en.votes} locale="en" loginHref="/login" profileHref={(h) => `/u/${h}`} olderLabel={en.problem.answers.older} /></table>,
    );
    await settle();
    expect(container.querySelector('a[href="/u/h90"]')?.textContent).toBe("h90");
    const older = () => [...container.querySelectorAll("button")].find((b) => b.textContent === en.problem.answers.older);
    await click(older()!);
    await settle();
    await click(older()!);
    await settle();
    expect([...container.querySelectorAll("tbody a[href^='/u/']")].map((a) => a.textContent)).toEqual(["h90", "h40", "h3"]);
    expect(older()).toBeUndefined();
  });
});

describe("AnswersLive while it loads", () => {
  it("asks nothing on its own when the page's query has already primed the newest page", async () => {
    const fetch = fakeApi({});
    vi.stubGlobal("fetch", fetch);
    const { graphql, ProblemAnswersDocument } = await import("@/shared/graphql");
    graphql.prime(ProblemAnswersDocument, { id: "p", limit: 50 }, { problemAnswers: answers });
    const { container } = await render(
      <table><AnswersLive problemId="p" copy={en.answersLive} votesCopy={en.votes} locale="en" loginHref="/login" profileHref={(h) => `/u/${h}`} olderLabel="Older" /></table>,
    );
    await settle();
    expect(container.querySelector('a[href="/u/ravi"]')).not.toBeNull();
    expect(fetch.mock.calls.filter(([url]) => String(url).includes("/api/graphql"))).toHaveLength(0);
  });

  it("shows skeleton rows of five cells, an upvote-sized block last, and no visible loading text", async () => {
    vi.stubGlobal("fetch", neverAnswers());
    const { container } = await render(
      <table>
        <AnswersLive problemId="p" copy={en.answersLive} votesCopy={en.votes} locale="en" loginHref="/login" profileHref={(h) => `/u/${h}`} olderLabel="Older" />
      </table>,
    );
    const view = loadingView(container);
    const rows = [...container.querySelectorAll("tbody tr")];
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row.querySelectorAll("td")).toHaveLength(5);
    expect(rows[0].querySelector("td:last-child [data-slot=skeleton]")?.className).toContain("size-11");
    expect(view.status).toBe(en.answersLive.loading);
    expect(view.statusHidden).toBe(true);
    expect(view.visibleText.trim()).toBe("");
  });
});
