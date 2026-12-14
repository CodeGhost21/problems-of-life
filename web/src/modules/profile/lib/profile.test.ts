import { describe, expect, it } from "vitest";
import type { Achievement } from "../types";
import { orderAchievements, progressOf, roman, shareUrl, xIntent } from "./profile";

const a = (id: Achievement["id"], kind: Achievement["kind"], tier: number, tiers: number[], have: number): Achievement => ({
  id,
  kind,
  tier,
  tiers,
  have,
  next: tiers[tier] ?? null,
  earnedAt: null,
});

describe("achievements", () => {
  it("puts earned trophies first, then earned badges, then the closest to being earned", () => {
    const order = orderAchievements([
      a("solver", "badge", 1, [1, 5, 25, 100], 2),
      a("regular", "badge", 0, [3, 7, 30], 2),
      a("first-proof", "trophy", 1, [1, 3, 10], 1),
      a("backer", "badge", 0, [1, 5, 20], 0),
      { ...a("solver", "badge", 1, [1], 1), id: "made-up" as Achievement["id"] },
    ]).map((x) => x.id);
    expect(order).toEqual(["first-proof", "solver", "regular", "backer"]);
  });

  it("measures progress as have out of the next threshold, as the text says", () => {
    expect(progressOf(a("solver", "badge", 1, [1, 5, 25, 100], 3))).toBe(0.6);
    expect(progressOf(a("solver", "badge", 0, [1, 5], 0))).toBe(0);
    expect(progressOf(a("early", "trophy", 1, [1], 1))).toBe(1);
  });

  it("writes tiers as Roman numerals", () => {
    expect([1, 2, 3, 4].map(roman)).toEqual(["I", "II", "III", "IV"]);
  });
});

describe("sharing", () => {
  it("links to the share page, and fills in X's compose form", () => {
    expect(shareUrl("Octo Cat", "solver")).toMatch(/\/share\/u\/Octo%20Cat\?a=solver$/);
    const intent = new URL(xIntent("I earned Solver & more", "https://problemsoflife.xyz/share/u/o"));
    expect(intent.origin + intent.pathname).toBe("https://x.com/intent/post");
    expect(intent.searchParams.get("text")).toBe("I earned Solver & more");
    expect(intent.searchParams.get("url")).toBe("https://problemsoflife.xyz/share/u/o");
  });
});
