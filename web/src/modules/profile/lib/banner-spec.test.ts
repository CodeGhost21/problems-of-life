import { describe, expect, it } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import type { Profile } from "../types";
import { rankMilestone } from "./banner";
import { bannerSpec } from "./banner-spec";

const profile = {
  handle: "ravi", githubId: 1, renamed: false, avatarUrl: "https://avatars.example/ravi", githubUrl: "g", joinedAt: null, rank: 7, points: 1234, boost: 1, wallet: null, tiny: null,
  stats: { sent: 9, proved: 4, firstProofs: 2, pieces: 0, reductions: 0, topics: 1, activeDays: 3, votesReceived: 0, proposed: 0, backed: 0, backedCents: 0, prizes: 0, prizeCents: 0 },
  achievements: [], proved: [], recent: [],
} as unknown as Profile;

describe("rank milestones", () => {
  it("names only what the rank itself proves", () => {
    expect([1, 2, 3, 4, 10, 11, 25, 26, 100, 101, null].map(rankMilestone)).toEqual([1, 3, 3, 10, 10, 25, 25, 100, 100, null, null]);
  });
});

describe("share banner words", () => {
  it("says the rank, the milestone and the numbers on a profile banner", () => {
    const spec = bannerSpec(profile, en.profile, "en");
    expect(spec.headline).toBe("ravi");
    expect(spec.chips).toEqual(["Rank #7", "Top 10"]);
    expect(spec.stats.map((s) => s.value)).toEqual(["1,234", "4", "2", "9"]);
    expect(spec.url).toContain("/share/u/ravi");
  });

  it("names the achievement and its tier on an achievement banner", () => {
    const achievement = { id: "solver", kind: "badge", tier: 2, tiers: [1, 5, 25, 100], have: 6, next: 25, earnedAt: null } as const;
    const spec = bannerSpec(profile, en.profile, "en", { ...achievement, tiers: [...achievement.tiers] });
    expect(spec.eyebrow).toBe("Achievement unlocked");
    expect(spec.headline).toBe("Solver II");
    expect(spec.chips[0]).toBe("Tier 2 of 4");
    expect(spec.url).toContain("?a=solver");
  });
});
