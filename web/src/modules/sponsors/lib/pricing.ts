import type { Interval } from "../types";

// The prices the server charges (Stripe prices by lookup key). Keep in step with pol-golang-backend.
const sponsorMonthCents = 100_000;

/** The title sponsor's month, paid once. GET /api/sponsors/title says the same (priceCents). */
export const titleMonthCents = 2_000_000;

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

/** The Sponsor plan's price per interval. */
export function sponsorPrice(interval: Interval): Price {
  if (interval === "month") return { chargeCents: sponsorMonthCents, perMonthCents: sponsorMonthCents, savedCents: 0 };
  const year = sponsorMonthCents * (12 - freeMonths);
  return { chargeCents: year, perMonthCents: year / 12, savedCents: sponsorMonthCents * freeMonths };
}
