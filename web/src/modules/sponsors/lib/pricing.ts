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

export interface AdViews {
  views: number;
  /** How many days were measured, when fewer than the window and `views` is projected from them; else null. */
  estimatedFrom: number | null;
}

/**
 * Page views over the last `window` days of `days` (oldest first). Measuring starts on the first day with a
 * view: with fewer days than the window since then, their daily average is projected over the whole window.
 */
export function adViews(days: { pageViews: number }[], window: number): AdViews | null {
  const start = days.findIndex((d) => d.pageViews > 0);
  if (start < 0) return null;
  const measured = Math.min(window, days.length - start);
  const total = days.slice(-measured).reduce((sum, d) => sum + d.pageViews, 0);
  if (total === 0) return null;
  return { views: Math.round((total / measured) * window), estimatedFrom: measured < window ? measured : null };
}

/** The Sponsor plan's price per interval. */
export function sponsorPrice(interval: Interval): Price {
  if (interval === "month") return { chargeCents: sponsorMonthCents, perMonthCents: sponsorMonthCents, savedCents: 0 };
  const year = sponsorMonthCents * (12 - freeMonths);
  return { chargeCents: year, perMonthCents: year / 12, savedCents: sponsorMonthCents * freeMonths };
}
