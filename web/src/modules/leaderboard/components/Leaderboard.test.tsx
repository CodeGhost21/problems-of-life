// @vitest-environment jsdom
import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { repoUrl } from "@/shared/site";
import { AnswerIntakeDocument, graphql } from "@/shared/graphql";
import { click, fakeApi, gql, neverAnswers, render, settle } from "@/shared/testing/render";
import { Leaderboard } from "./Leaderboard";

afterEach(() => vi.unstubAllGlobals());

const board = (over: Record<string, unknown> = {}) => ({ rows: [], scoringVersion: null, starMultiplier: null, starBonusPoints: null, ...over });

/** The page's one query: an empty board, nothing else unless a test says. */
const pageData = (over: Record<string, unknown> = {}) => ({
  leaderboard: board(),
  highlights: null,
  walletTiers: null,
  catalogSite: { totumVersion: "0.4.0", intake: "pol" },
  ...over,
});

const graphqlCalls = (fetch: ReturnType<typeof fakeApi>) =>
  fetch.mock.calls.map(([url]) => new URL(String(url), "http://site.test")).filter((url) => url.pathname === "/api/graphql").map((url) => url.searchParams.get("operationName"));

it.each([undefined, 5])("shows the star invitation only when the API offers a bonus (%s)", async (starBonusPoints) => {
  vi.stubGlobal("fetch", fakeApi({
    "GQL LeaderboardPage": () => gql(pageData({ leaderboard: board({ starBonusPoints: starBonusPoints ?? null }), podium: board() })),
  }));
  const page = await render(<Leaderboard copy={en.leaderboard} items={en.profile.items} locale="en" sort="firstProofs" />);
  await settle();
  const link = page.container.querySelector(`a[href="${repoUrl}"]`);
  if (starBonusPoints) {
    expect(link?.textContent).toBe(en.leaderboard.starBonus.link);
    expect(page.container.textContent).toContain("+5 points");
  } else {
    expect(link).toBeNull();
  }
  page.unmount();
});

it("keeps the star multiplier inside the TINY card when tabs change", async () => {
  vi.stubGlobal("fetch", fakeApi({
    "GQL LeaderboardPage": () => gql(pageData({
      leaderboard: board({ scoringVersion: 1, starMultiplier: 1.5 }),
      walletTiers: { chain: "solana", token: null, tiers: [{ min: 100_000, boost: 1.5 }, { min: 1_000_000, boost: 3 }, { min: 10_000_000, boost: 6 }] },
    })),
  }));
  const page = await render(<Leaderboard copy={en.leaderboard} items={en.profile.items} locale="en" sort="points" />);
  await settle();
  const starCard = page.container.querySelector(`a[href="${repoUrl}"]`)?.closest("section");
  expect(starCard?.querySelector("h2")?.textContent).toBe(en.leaderboard.tinyBoost.title);
  expect([...starCard!.querySelectorAll("ul > li")].map((row) => row.textContent)).toEqual([
    "Star on GitHub1.5×", "Hold 100,000+ TINY1.5×", "Hold 1,000,000+ TINY3×", "Hold 10,000,000+ TINY6×",
  ]);
  const details = [...page.container.querySelectorAll('[role="tab"]')].find((tab) => tab.textContent === en.leaderboard.tabs.details);
  await act(async () => {
    details?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  });
  expect(page.container.textContent).toContain(en.leaderboard.rules.scored[0]);
  expect(page.container.querySelector(`a[href="${repoUrl}"]`)?.closest("section")).toBe(starCard);
  page.unmount();
});

it("opens on the rankings and keeps TINY below each tab", async () => {
  const copy = en.leaderboard;
  const fetch = fakeApi({
    "GQL LeaderboardPage": (_, variables) => {
      expect(variables).toEqual({ sort: "points", window: "24h", byPoints: true });
      return gql(pageData({
        leaderboard: board({ scoringVersion: 1 }),
        highlights: {
          totals: { people: 0, firstProofs: 0, proved: 0, prizes: 0, prizeCents: 0, awards: 0 },
          updatedAt: "2026-12-15T00:00:00.000Z",
          firstProofs: null, prizes: [], awards: [],
        },
        walletTiers: { chain: "solana", token: null, tiers: [] },
      }));
    },
  });
  vi.stubGlobal("fetch", fetch);
  const page = await render(<Leaderboard copy={copy} items={en.profile.items} locale="en" sort="points" />, "/leaderboard");
  await settle();
  const headings = () => [...page.container.querySelectorAll("h2")].map((heading) => heading.textContent);
  const tabs = [...page.container.querySelectorAll('[role="tab"]')];
  const [rankings, history, details, badges] = tabs;
  try {
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      copy.tabs.rankings, copy.tabs.history, copy.tabs.details, copy.tabs.badges,
    ]);
    expect(rankings.getAttribute("aria-selected")).toBe("true");
    expect(headings()).toEqual([copy.tableTitle, copy.tinyBoost.title]);
    expect(page.container.querySelector("table")).not.toBeNull();
    // One request for the whole first view, and how answers arrive is kept for the rest of the site.
    expect(graphqlCalls(fetch)).toEqual(["LeaderboardPage"]);
    expect(graphql.peek(AnswerIntakeDocument, {})).toEqual({ ok: true, data: { catalogSite: { totumVersion: "0.4.0", intake: "pol" } }, errors: [] });

    await act(async () => {
      history.dispatchEvent(new MouseEvent("mousedown", { button: 0, bubbles: true }));
    });
    expect(history.getAttribute("aria-selected")).toBe("true");
    expect(headings()).toEqual([copy.firsts.title, copy.prizes.title, copy.tinyBoost.title]);
    expect(page.container.textContent).toContain(copy.firsts.empty);
    expect(page.container.textContent).toContain(copy.prizes.empty);

    await act(async () => {
      details.dispatchEvent(new MouseEvent("mousedown", { button: 0, bubbles: true }));
    });
    expect(details.getAttribute("aria-selected")).toBe("true");
    expect(headings()).toEqual([
      copy.pointsModel.title, copy.success.title, copy.rules.title, copy.tinyBoost.title,
    ]);
    expect(page.container.querySelector("table")).toBeNull();

    await act(async () => {
      badges.dispatchEvent(new MouseEvent("mousedown", { button: 0, bubbles: true }));
    });
    expect(badges.getAttribute("aria-selected")).toBe("true");
    expect(headings()).toEqual([copy.awards.title, copy.tinyBoost.title]);
  } finally {
    page.unmount();
  }
});

it.each(["?tab=details", "#points-model"])("opens the explanation from /leaderboard%s", async (suffix) => {
  vi.stubGlobal("fetch", fakeApi({}));
  const page = await render(
    <Leaderboard copy={en.leaderboard} items={en.profile.items} locale="en" sort="points" />,
    `/leaderboard${suffix}`,
  );
  try {
    expect(page.container.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toBe(en.leaderboard.tabs.details);
    expect(page.container.querySelector("#points-model")).not.toBeNull();
  } finally {
    page.unmount();
  }
});

it("switches the podium and table to the chosen window and preserves the sort", async () => {
  const points = (handle: string) => board({ rows: [{
    rank: 1, githubId: 1, handle, renamed: false, firstProofs: 1, proved: 1, sent: 1, points: 100, scoringVersion: 1,
    proofPoints: 100, reductionPoints: 0, pointDeductions: 0, starMultiplier: 1, boost: 1, wallet: null, tiny: null,
  }], scoringVersion: 1 });
  const weekly = (sort: unknown) => (sort === "points" ? points("weekly-podium") : points("weekly-table"));
  const fetch = fakeApi({
    "GQL LeaderboardPage": (_, variables) => {
      expect(variables).toEqual({ sort: "firstProofs", window: "24h", byPoints: false });
      return gql(pageData({ leaderboard: points("daily-table"), podium: points("daily-podium") }));
    },
    "GQL LeaderboardRows": (_, variables) => {
      expect(variables.window).toBe("7d");
      return gql({ leaderboard: weekly(variables.sort) });
    },
    "GQL LeaderboardPodium": () => gql({ first: null, second: null, third: null }),
  });
  vi.stubGlobal("fetch", fetch);
  const copy = en.leaderboard;
  const { container, unmount } = await render(
    <Leaderboard copy={copy} items={en.profile.items} locale="en" sort="firstProofs" />,
    "/leaderboard?sort=firstProofs",
  );
  try {
    const windows = container.querySelector(`nav[aria-label="${copy.windows.label}"]`);
    expect(windows?.querySelector('[aria-current="page"]')?.textContent).toBe(copy.windows.day);
    expect(container.textContent).toContain("daily-podium");
    expect(container.querySelector("tbody")?.textContent).toContain("daily-table");
    const weeklyLink = windows?.querySelector('a[href="/leaderboard?sort=firstProofs&window=7d"]');
    expect(graphqlCalls(fetch)).toEqual(["LeaderboardPage", "LeaderboardPodium"]);
    await click(weeklyLink ?? null);
    await settle();
    // The tab asks only for the rows: the table's order and the podium's.
    expect(graphqlCalls(fetch).slice(2).sort()).toEqual(["LeaderboardPodium", "LeaderboardRows", "LeaderboardRows"]);
    expect(windows?.querySelector('[aria-current="page"]')?.textContent).toBe(copy.windows.week);
    expect(container.textContent).toContain("weekly-podium");
    expect(container.querySelector("tbody")?.textContent).toContain("weekly-table");
  } finally {
    unmount();
  }
});

it("opens Badges from its direct link while the awards load", async () => {
  vi.stubGlobal("fetch", neverAnswers());
  const page = await render(
    <Leaderboard copy={en.leaderboard} items={en.profile.items} locale="en" sort="points" />,
    "/leaderboard?tab=badges",
  );
  try {
    expect(page.container.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toBe(en.leaderboard.tabs.badges);
    expect(page.container.querySelector('[role="tabpanel"] section[aria-busy="true"] h2')?.textContent).toBe(en.leaderboard.awards.title);
    expect(page.container.textContent).not.toContain(en.leaderboard.firsts.title);
  } finally {
    page.unmount();
  }
});

it("shows statement submitters and formalizers alongside the combined points board", async () => {
  const fetch = fakeApi({
    "GQL LeaderboardPage": () => gql(pageData({
      topProblemSubmitters: [{ handle: "statement-writer", problems: 1016, points: 25 }],
      topFormalizers: [{ handle: "formalizer", problems: 3, points: 30 }],
    })),
  });
  vi.stubGlobal("fetch", fetch);
  const page = await render(<Leaderboard copy={en.leaderboard} items={en.profile.items} locale="en" sort="points" />, "/leaderboard");
  try {
    await settle();
    expect(page.container.querySelector("#leaderboard-submitters")?.textContent).toBe(en.submit.board.title);
    expect(page.container.querySelector("#leaderboard-formalizers")?.textContent).toBe(en.formalize.board.title);
    expect(page.container.querySelector('a[href="/u/statement-writer"]')?.textContent).toContain("1,016");
    expect(page.container.querySelector('a[href="/u/formalizer"]')?.textContent).toContain("30");
    expect(page.container.querySelector("table")).not.toBeNull();
    expect(graphqlCalls(fetch)).toEqual(["LeaderboardPage"]);
  } finally {
    page.unmount();
  }
});
