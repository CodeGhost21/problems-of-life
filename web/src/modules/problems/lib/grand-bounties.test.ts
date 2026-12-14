import { describe, expect, it } from "vitest";
import type { GrandBounty, Problem, UpcomingProblem } from "../types";
import { getGrandBounties, viewGrandBounty } from "./grand-bounties";
import { getProblems, getUpcomingProblems } from "./get-problems";

describe("grand bounties", () => {
  it("name only pieces that are listed or being stated", () => {
    const known = new Set([...getProblems(), ...getUpcomingProblems()].map((p) => p.id));
    for (const bounty of getGrandBounties()) {
      expect(bounty.pieces.filter((id) => !known.has(id)), bounty.id).toEqual([]);
      expect(bounty.doesNotShow.length, bounty.id).toBeGreaterThan(0);
    }
  });

  it("have unique ids", () => {
    const ids = getGrandBounties().map((b) => b.id);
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
