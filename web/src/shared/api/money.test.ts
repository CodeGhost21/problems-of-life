import { describe, expect, it } from "vitest";
import { dollarsToCents, formatCents } from "./money";

describe("formatCents", () => {
  it("shows whole dollars without cents", () => {
    expect(formatCents(100_000, "en")).toBe("$1,000");
    expect(formatCents(0, "en")).toBe("$0");
  });
  it("shows cents when there are some", () => {
    expect(formatCents(1250, "en")).toBe("$12.50");
  });
});

describe("dollarsToCents", () => {
  it("reads what a person types", () => {
    expect(dollarsToCents("25")).toBe(2500);
    expect(dollarsToCents(" 25.5 ")).toBe(2550);
    expect(dollarsToCents("$1,000.05")).toBe(100_005);
  });
  it("refuses anything that is not an amount", () => {
    expect(dollarsToCents("")).toBeNull();
    expect(dollarsToCents("ten")).toBeNull();
    expect(dollarsToCents("-5")).toBeNull();
    expect(dollarsToCents("5.001")).toBeNull();
    expect(dollarsToCents("1e3")).toBeNull();
  });
});
