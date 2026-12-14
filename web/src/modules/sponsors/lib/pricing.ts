import type { Interval, Plan } from "../types";

// The prices the server charges (inline Stripe price_data). Keep in step with pol-golang-backend.
const monthlyCents: Record<Plan, number> = { pro: 100_000, max: 500_000 };

/** A year costs nine months' price. */
export const freeMonths = 3;

export interface Price {
  /** What one payment is: a month's price, or a year's. */
  chargeCents: number;
  /** The same spread over the months it pays for. */
  perMonthCents: number;
  /** Against paying by the month for the same time. */
  savedCents: number;
}

export function planPrice(plan: Plan, interval: Interval): Price {
  const month = monthlyCents[plan];
  if (interval === "month") return { chargeCents: month, perMonthCents: month, savedCents: 0 };
  const year = month * (12 - freeMonths);
  return { chargeCents: year, perMonthCents: year / 12, savedCents: month * freeMonths };
}
