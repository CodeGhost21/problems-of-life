import { describe, expect, it } from "vitest";
import { chooseInterval, choosePayWith, initialBilling } from "./billing";

describe("sponsor billing", () => {
  it("starts on card, billed monthly", () => {
    expect(initialBilling).toEqual({ payWith: "card", interval: "month" });
  });

  it("allows stablecoin by the month: choosing it keeps the interval", () => {
    expect(choosePayWith(initialBilling, "stablecoin")).toEqual({ payWith: "stablecoin", interval: "month" });
    expect(choosePayWith({ payWith: "card", interval: "year" }, "stablecoin")).toEqual({ payWith: "stablecoin", interval: "year" });
  });

  it("keeps the current interval when switching back to card", () => {
    expect(choosePayWith({ payWith: "stablecoin", interval: "year" }, "card")).toEqual({ payWith: "card", interval: "year" });
    expect(choosePayWith({ payWith: "stablecoin", interval: "month" }, "card")).toEqual({ payWith: "card", interval: "month" });
  });

  it("lets either way of paying pick either interval", () => {
    expect(chooseInterval({ payWith: "stablecoin", interval: "year" }, "month")).toEqual({ payWith: "stablecoin", interval: "month" });
    expect(chooseInterval({ payWith: "card", interval: "month" }, "year")).toEqual({ payWith: "card", interval: "year" });
  });
});
