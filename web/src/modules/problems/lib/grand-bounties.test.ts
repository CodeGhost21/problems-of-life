import { describe, expect, it } from "vitest";
import { grandBounties } from "@/shared/testing/catalog-fixture";
import type { GrandBounty, Problem, UpcomingProblem } from "../types";
import { viewGrandBounty } from "./grand-bounties";

describe("grand bounties", () => {
  it("have unique ids", () => {
    const ids = grandBounties.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("count proved pieces and add up the money on them", () => {
    const bounty = { id: "x", pieces: ["a", "b", "c", "gone"] } as GrandBounty;
    const listed = [
      { id: "a", title: "A", status: "proved" },
      { id: "b", title: "B", status: "open" },
    ] as Problem[];
    const stated = [{ id: "c", title: "C" }] as UpcomingProblem[];
    const view = viewGrandBounty(bounty, new Map([["a", 500], ["b", 250], ["z", 9]]), listed, stated);
    expect(view.found.map((p) => [p.id, p.status])).toEqual([["a", "proved"], ["b", "open"], ["c", "stated"]]);
    expect(view.proved).toBe(1);
    expect(view.poolCents).toBe(750);
    expect(viewGrandBounty(bounty, undefined, listed, stated).poolCents).toBeNull();
  });
});
