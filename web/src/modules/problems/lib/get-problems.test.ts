import { describe, expect, it } from "vitest";
import type { Problem } from "../types";
import { linkPieces } from "./get-problems";

const problem = (id: string, extra: Partial<Problem> = {}): Problem =>
  ({ id, title: id, status: "open", parent: null, gap: null, plan: null, reduction: null, children: [], pieces: { total: 0, proved: 0 }, ...extra }) as Problem;

describe("linkPieces", () => {
  const plan = 'a() and b() and c()\nsorry("first step")\nsorry("second step")\nsorry("third step")';
  const linked = linkPieces([
    problem("whole", { plan }),
    problem("z-piece", { parent: "whole", gap: "first step", status: "proved" }),
    problem("a-piece", { parent: "whole", gap: "third step" }),
    problem("m-piece", { parent: "whole", gap: "second step" }),
    problem("orphan", { parent: "gone", gap: "x" }),
  ]);
  const byId = new Map(linked.map((p) => [p.id, p]));

  it("lists a parent's pieces in the order of their gaps in its plan", () => {
    expect(byId.get("whole")?.children).toEqual(["z-piece", "m-piece", "a-piece"]);
  });

  it("counts the proved pieces", () => {
    expect(byId.get("whole")?.pieces).toEqual({ total: 3, proved: 1 });
  });

  it("drops a parent that is not listed", () => {
    expect(byId.get("orphan")?.parent).toBeNull();
  });
});
