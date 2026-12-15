import { describe, expect, it } from "vitest";
import { boosted, highlightsFromGraph } from "./highlights";

describe("highlights", () => {
  it("reads lists the server left null as empty", () => {
    const totals = { people: 0, firstProofs: 0, proved: 0, prizes: 0, prizeCents: 0, awards: 0 };
    const out = highlightsFromGraph({
      totals,
      firstProofs: null,
      prizes: null,
      awards: [{ id: "solver", kind: "badge", holders: 0, top: null }],
      updatedAt: "2026-12-15T00:00:00.000Z",
    });
    expect(out).toEqual({ totals, firstProofs: [], prizes: [], awards: [{ id: "solver", kind: "badge", holders: 0, top: [] }], updatedAt: "2026-12-15T00:00:00.000Z" });
  });

  it("multiplies points by a boost, to one decimal as the server does", () => {
    expect(boosted(100, 1.5)).toBe(150);
    expect(boosted(33, 1.5)).toBe(49.5);
    expect(boosted(10.1, 3)).toBe(30.3);
  });
});
