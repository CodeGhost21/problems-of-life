import { describe, expect, it } from "vitest";
import { grandBounties } from "@/shared/testing/catalog-fixture";
import { orbConfig, orbConfigs, orbFallback, orbTokens } from "./orb-config";

const ids = grandBounties.map((b) => b.id);

describe("orb config", () => {
  it("has grand bounty ids that are unique", () => {
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("gives every grand bounty its own decoration and a pair of rim colours", () => {
    for (const id of ids) {
      expect(orbConfigs[id], id).toBeDefined();
      expect(orbConfig(id).rim).toHaveLength(2);
    }
    const decorations = ids.map((id) => orbConfigs[id].decoration);
    expect(new Set(decorations).size).toBe(ids.length);
  });

  it("names only grand bounties that exist", () => {
    expect(Object.keys(orbConfigs).sort()).toEqual([...ids].sort());
  });

  it("falls back to a plain orb for a bounty it does not know", () => {
    expect(orbConfig("not-a-bounty")).toBe(orbFallback);
  });

  it("picks every colour from the --orb-* tokens the scene reads", () => {
    const hues = Object.values(orbConfigs).flatMap((c) => [...c.rim, c.accent]);
    for (const hue of hues) expect(orbTokens).toContain(hue);
    expect(orbTokens).toEqual(expect.arrayContaining(["spark", "body"]));
  });

  it("keeps each blob small enough for its decoration to show round it", () => {
    for (const c of Object.values(orbConfigs)) {
      expect(c.radius).toBeGreaterThan(0.5);
      expect(c.radius).toBeLessThan(1);
      expect(c.body).toBeGreaterThan(0);
      expect(c.body).toBeLessThanOrEqual(1);
    }
  });
});
