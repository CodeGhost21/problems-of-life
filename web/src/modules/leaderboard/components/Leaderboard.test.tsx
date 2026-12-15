// @vitest-environment jsdom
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
  expect(page.container.textContent).toContain(en.leaderboard.pointsRuleV1);
  page.unmount();
});
