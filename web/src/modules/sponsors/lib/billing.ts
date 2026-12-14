import type { Interval, PayWith } from "../types";

// How a sponsor pays: card or stablecoin, by the month or the year, in any combination.

export interface Billing {
  payWith: PayWith;
  interval: Interval;
}

/** Card, billed monthly: the smallest commitment. Yearly (three months free) is one click away. */
export const initialBilling: Billing = { payWith: "card", interval: "month" };

/** Changing how to pay keeps the interval. */
export function choosePayWith(billing: Billing, payWith: PayWith): Billing {
  return { ...billing, payWith };
}

export function chooseInterval(billing: Billing, interval: Interval): Billing {
  return { ...billing, interval };
}
