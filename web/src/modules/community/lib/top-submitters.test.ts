import { describe, expect, it } from "vitest";
import { ageOf, topSubmitters } from "./top-submitters";

const p = (handle: string, status: "approved" | "pending" | "rejected" = "approved") => ({ author: { handle }, status });

describe("top submitters", () => {
  it("ranks authors by approved problems and gives 5 points for each", () => {
    expect(topSubmitters([p("a"), p("b"), p("b"), p("c", "pending"), p("c", "rejected")])).toEqual([
      { handle: "b", problems: 2, points: 10 },
      { handle: "a", problems: 1, points: 5 },
    ]);
  });
  it("keeps only the first few", () => {
    expect(topSubmitters([p("a"), p("b"), p("c")], 2)).toHaveLength(2);
  });
});

describe("age", () => {
  const now = Date.parse("2026-12-15T12:00:00Z");
  it("says how long ago in the reader's language", () => {
    expect(ageOf("2026-12-15T09:00:00Z", "en", now)).toBe("3 hours ago");
    expect(ageOf("2026-12-13T12:00:00Z", "en", now)).toBe("2 days ago");
    expect(ageOf("2026-12-15T11:59:30Z", "en", now)).toBe("now");
  });
});
