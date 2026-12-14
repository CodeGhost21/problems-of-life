// Sponsorships and the site's numbers (docs/plans/growth.md in pol-golang-backend, section 5).

export const plans = ["pro", "max"] as const;
export type Plan = (typeof plans)[number];

export const intervals = ["month", "year"] as const;
export type Interval = (typeof intervals)[number];

export const payWiths = ["card", "stablecoin"] as const;
/** Stablecoin is USDC through Stripe, and only for a year paid up front. */
export type PayWith = (typeof payWiths)[number];

/** GET /api/sponsors: active sponsors, max first, then oldest first. */
export interface Sponsor {
  name: string;
  url: string;
  logoUrl: string | null;
  plan: Plan;
}

/** GET /api/stats */
export interface SiteStats {
  users: number;
  solvers: number;
  answers: number;
  provedAnswers: number;
  problems: number;
  communityProblems: number;
  votes: number;
  bountyCents: number;
  sponsors: number;
  wallets: number;
  updatedAt: string;
}

/** POST /api/sponsors/checkout */
export interface SponsorCheckout {
  plan: Plan;
  interval: Interval;
  payWith: PayWith;
  name: string;
  url: string;
  logoUrl?: string;
}
