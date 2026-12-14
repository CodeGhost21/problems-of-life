import { describe, expect, it } from "vitest";
import { freeMonths, planPrice } from "./pricing";

describe("planPrice", () => {
  it("charges the monthly price by the month", () => {
    expect(planPrice("pro", "month")).toEqual({ chargeCents: 100_000, perMonthCents: 100_000, savedCents: 0 });
    expect(planPrice("max", "month")).toEqual({ chargeCents: 500_000, perMonthCents: 500_000, savedCents: 0 });
  });

  it("charges nine months for a year: three months free", () => {
    expect(freeMonths).toBe(3);
    expect(planPrice("pro", "year")).toEqual({ chargeCents: 900_000, perMonthCents: 75_000, savedCents: 300_000 });
    expect(planPrice("max", "year")).toEqual({ chargeCents: 4_500_000, perMonthCents: 375_000, savedCents: 1_500_000 });
  });
});
