import { describe, expect, it } from "vitest";
import { chooseInterval, choosePayWith, initialBilling, monthlyAllowed } from "./billing";

describe("sponsor billing", () => {
  it("starts on card, billed yearly", () => {
    expect(initialBilling).toEqual({ payWith: "card", interval: "year" });
  });

  it("forces a year when stablecoin is chosen", () => {
    expect(choosePayWith({ payWith: "card", interval: "month" }, "stablecoin")).toEqual({ payWith: "stablecoin", interval: "year" });
  });

  it("keeps the year when switching back to card", () => {
    const stablecoin = choosePayWith({ payWith: "card", interval: "month" }, "stablecoin");
    expect(choosePayWith(stablecoin, "card")).toEqual({ payWith: "card", interval: "year" });
  });

  it("refuses monthly while paying in stablecoin, and allows it with a card", () => {
    expect(chooseInterval({ payWith: "stablecoin", interval: "year" }, "month")).toEqual({ payWith: "stablecoin", interval: "year" });
    expect(chooseInterval({ payWith: "card", interval: "year" }, "month")).toEqual({ payWith: "card", interval: "month" });
    expect(monthlyAllowed("stablecoin")).toBe(false);
    expect(monthlyAllowed("card")).toBe(true);
  });
});
