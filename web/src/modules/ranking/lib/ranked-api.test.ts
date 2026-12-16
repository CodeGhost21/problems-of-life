import { describe, expect, it } from "vitest";
import { poolsOf } from "./ranked-api";

describe("poolsOf", () => {
  it("keeps only the problems with money", () => {
    expect(poolsOf([{ id: "a", bountyCents: 0 }, { id: "b", bountyCents: 500 }])).toEqual(new Map([["b", 500]]));
  });
});
