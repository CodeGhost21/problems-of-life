import type { Interval, PayWith } from "../types";

// How a sponsor pays. A card can be billed monthly or yearly; stablecoin is paid a year up front.

export interface Billing {
  payWith: PayWith;
  interval: Interval;
}

/** Card, billed monthly: the smallest commitment. Yearly (three months free) is one click away. */
export const initialBilling: Billing = { payWith: "card", interval: "month" };

export const monthlyAllowed = (payWith: PayWith): boolean => payWith === "card";

/** Stablecoin forces a year. Going back to card keeps the current interval, so it stays a year. */
export function choosePayWith(billing: Billing, payWith: PayWith): Billing {
  return { payWith, interval: monthlyAllowed(payWith) ? billing.interval : "year" };
}

/** Monthly is refused while paying in stablecoin. */
export function chooseInterval(billing: Billing, interval: Interval): Billing {
  return interval === "month" && !monthlyAllowed(billing.payWith) ? billing : { ...billing, interval };
}
