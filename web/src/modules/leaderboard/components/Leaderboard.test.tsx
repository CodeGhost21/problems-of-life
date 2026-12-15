// @vitest-environment jsdom
import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { repoUrl } from "@/shared/site";
import { fakeApi, json, render, settle } from "@/shared/testing/render";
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
    expect(page.container.textContent).toContain("bonus of +5");
  } else {
    expect(link).toBeNull();
  }
  page.unmount();
});

it("shows the separate star multiplier on the scoring board", async () => {
  vi.stubGlobal("fetch", fakeApi({
    "GET /api/leaderboard?sort=points": () => json(200, { rows: [], scoringVersion: 1, starMultiplier: 1.5 }),
  }));
  const page = await render(<Leaderboard copy={en.leaderboard} items={en.profile.items} locale="en" sort="points" />);
  await settle();
  expect(page.container.textContent).toContain("×1.5 proof multiplier");
  const details = page.container.querySelectorAll('[role="tab"]')[1];
  await act(async () => {
    details.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  });
  expect(page.container.textContent).toContain(en.leaderboard.pointsRuleV1);
  page.unmount();
});

it("opens on the rankings and keeps TINY below either tab", async () => {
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
  const [rankings, details] = page.container.querySelectorAll('[role="tab"]');
  try {
    expect(rankings.getAttribute("aria-selected")).toBe("true");
    expect(headings()).toEqual([copy.podium.title, copy.tableTitle, copy.tinyBoost.title]);
    expect(page.container.querySelector("table")).not.toBeNull();

    await act(async () => {
      details.dispatchEvent(new MouseEvent("mousedown", { button: 0, bubbles: true }));
    });
    expect(details.getAttribute("aria-selected")).toBe("true");
    expect(headings()).toEqual([
      copy.rules.title, copy.pointsModel.title, copy.success.title, copy.firsts.title,
      copy.prizes.title, copy.awards.title, copy.tinyBoost.title,
    ]);
    expect(page.container.querySelector("table")).toBeNull();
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
