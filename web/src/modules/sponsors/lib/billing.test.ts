import { describe, expect, it } from "vitest";
import { chooseInterval, choosePayWith, initialBilling, monthlyAllowed } from "./billing";

describe("sponsor billing", () => {
  it("starts on card, billed monthly", () => {
    expect(initialBilling).toEqual({ payWith: "card", interval: "month" });
  });

  it("forces a year when stablecoin is chosen", () => {
    expect(choosePayWith({ payWith: "card", interval: "month" }, "stablecoin")).toEqual({ payWith: "stablecoin", interval: "year" });
  });

  it("forces a year from the default when stablecoin is chosen", () => {
    expect(choosePayWith(initialBilling, "stablecoin")).toEqual({ payWith: "stablecoin", interval: "year" });
  });

  it("keeps the current interval when switching back to card", () => {
    const stablecoin = choosePayWith(initialBilling, "stablecoin");
    expect(choosePayWith(stablecoin, "card")).toEqual({ payWith: "card", interval: "year" });
    expect(choosePayWith({ payWith: "card", interval: "month" }, "card")).toEqual({ payWith: "card", interval: "month" });
  });

  it("refuses monthly while paying in stablecoin, and allows it with a card", () => {
    expect(chooseInterval({ payWith: "stablecoin", interval: "year" }, "month")).toEqual({ payWith: "stablecoin", interval: "year" });
    expect(chooseInterval({ payWith: "card", interval: "year" }, "month")).toEqual({ payWith: "card", interval: "month" });
    expect(monthlyAllowed("stablecoin")).toBe(false);
    expect(monthlyAllowed("card")).toBe(true);
  });
});
