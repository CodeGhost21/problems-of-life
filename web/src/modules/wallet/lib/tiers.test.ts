import { describe, expect, it } from "vitest";
import { tierLines, tinyTiers } from "./tiers";

describe("tinyTiers", () => {
  it("are 100k for ×1.5, 1M for ×2 and 10M for ×3", () => {
    expect(tinyTiers).toEqual([
      { min: 100_000, boost: 1.5 },
      { min: 1_000_000, boost: 2 },
      { min: 10_000_000, boost: 3 },
    ]);
  });
  it("are written for the page from one template", () => {
    expect(tierLines("{amount} TINY or more: ×{boost} points", "en")).toEqual([
      "100,000 TINY or more: ×1.5 points",
      "1,000,000 TINY or more: ×2 points",
      "10,000,000 TINY or more: ×3 points",
    ]);
  });
});
