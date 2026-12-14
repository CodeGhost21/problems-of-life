import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeApi, json } from "@/shared/testing/render";
import { fetchTiers, tierLines } from "./tiers";

afterEach(() => vi.unstubAllGlobals());

describe("fetchTiers", () => {
  it("reads the boost tiers the server applies", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GET /api/wallets/tiers": () => json(200, { chain: "solana", token: "mint", tiers: [{ min: 250000, boost: 1.5 }] }) }));
    expect(await fetchTiers()).toEqual({ ok: true, data: { chain: "solana", token: "mint", tiers: [{ min: 250000, boost: 1.5 }] } });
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
