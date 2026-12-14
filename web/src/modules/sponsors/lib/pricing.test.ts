import { describe, expect, it } from "vitest";
import { freeMonths, sponsorPrice, titleWeekCents } from "./pricing";

describe("sponsorPrice", () => {
  it("charges $1,000 by the month", () => {
    expect(sponsorPrice("month")).toEqual({ chargeCents: 100_000, perMonthCents: 100_000, savedCents: 0 });
  });

  it("charges nine months for a year: three months free", () => {
    expect(freeMonths).toBe(3);
    expect(sponsorPrice("year")).toEqual({ chargeCents: 900_000, perMonthCents: 75_000, savedCents: 300_000 });
  });

  it("prices the title sponsor at $5,000 a week", () => {
    expect(titleWeekCents).toBe(500_000);
  });
});
