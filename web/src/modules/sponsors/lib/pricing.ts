import type { Interval } from "../types";

// The prices the server charges (Stripe prices by lookup key). Keep in step with the API server.
const sponsorMonthCents = 100_000;

/** The title sponsor's week, paid once. GET /api/sponsors/title says the same (priceCents). */
export const titleWeekCents = 500_000;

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

/** What 1,000 page views cost, in whole cents. Null without measured views: there is nothing to divide by. */
export function cpmCents(priceCents: number, pageViews: number | null): number | null {
  return pageViews ? Math.round((priceCents * 1000) / pageViews) : null;
}

/** The Sponsor plan's price per interval. */
export function sponsorPrice(interval: Interval): Price {
  if (interval === "month") return { chargeCents: sponsorMonthCents, perMonthCents: sponsorMonthCents, savedCents: 0 };
  const year = sponsorMonthCents * (12 - freeMonths);
  return { chargeCents: year, perMonthCents: year / 12, savedCents: sponsorMonthCents * freeMonths };
}
