import { afterEach, describe, expect, it, vi } from "vitest";
import { tierLines, tiersFromGraph } from "./tiers";

afterEach(() => vi.unstubAllGlobals());

describe("tiersFromGraph", () => {
  it("keeps the tiers, and reads a null list as none", () => {
    expect(tiersFromGraph({ chain: "solana", token: "mint", tiers: [{ min: 250000, boost: 1.5 }] })).toEqual({ chain: "solana", token: "mint", tiers: [{ min: 250000, boost: 1.5 }] });
    expect(tiersFromGraph({ chain: "solana", token: null, tiers: null })).toEqual({ chain: "solana", token: null, tiers: [] });
  });
});

describe("tierLines", () => {
  it("writes one line per server tier from one template", () => {
    const tiers = [
      { min: 100_000, boost: 1.5 },
      { min: 1_000_000, boost: 2 },
      { min: 10_000_000, boost: 3 },
    ];
    expect(tierLines(tiers, "{amount} TINY or more: ×{boost} points", "en")).toEqual([
      "100,000 TINY or more: ×1.5 points",
      "1,000,000 TINY or more: ×2 points",
      "10,000,000 TINY or more: ×3 points",
    ]);
  });
});
