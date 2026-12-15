// @vitest-environment jsdom
import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { repoUrl } from "@/shared/site";
import { click, fakeApi, json, neverAnswers, render, settle } from "@/shared/testing/render";
import { Leaderboard } from "./Leaderboard";

afterEach(() => vi.unstubAllGlobals());

it.each([undefined, 5])("shows the star invitation only when the API offers a bonus (%s)", async (starBonusPoints) => {
  vi.stubGlobal("fetch", fakeApi({
    "GET /api/leaderboard?sort=firstProofs": () => json(200, { rows: [], starBonusPoints }),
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
    "GET /api/leaderboard?sort=points": () => json(200, { rows: [], scoringVersion: 1, starMultiplier: 1.5 }),
    "GET /api/wallets/tiers": () => json(200, {
      chain: "solana",
      tiers: [{ min: 100_000, boost: 1.5 }, { min: 1_000_000, boost: 3 }, { min: 10_000_000, boost: 6 }],
    }),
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
  vi.stubGlobal("fetch", fakeApi({
    "GET /api/leaderboard?sort=points": () => json(200, { rows: [], scoringVersion: 1 }),
    "GET /api/highlights": () => json(200, {
      totals: { people: 0, firstProofs: 0, proved: 0, prizes: 0, prizeCents: 0, awards: 0 },
      updatedAt: "2026-12-15T00:00:00.000Z",
      firstProofs: [], prizes: [], awards: [],
    }),
    "GET /api/wallets/tiers": () => json(200, { chain: "solana", tiers: [] }),
  }));
  const page = await render(<Leaderboard copy={copy} items={en.profile.items} locale="en" sort="points" />, "/leaderboard");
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
  const points = (handle: string) => ({ rows: [{
    rank: 1, githubId: 1, handle, renamed: false, firstProofs: 1, proved: 1, sent: 1, points: 100,
  }], scoringVersion: 1 });
  vi.stubGlobal("fetch", fakeApi({
    "GET /api/leaderboard?sort=points": () => json(200, points("daily-podium")),
    "GET /api/leaderboard?sort=firstProofs": () => json(200, points("daily-table")),
    "GET /api/leaderboard?sort=points&window=7d": () => json(200, points("weekly-podium")),
    "GET /api/leaderboard?sort=firstProofs&window=7d": () => json(200, points("weekly-table")),
  }));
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
    const weekly = windows?.querySelector('a[href="/leaderboard?sort=firstProofs&window=7d"]');
    await click(weekly ?? null);
    await settle();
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
