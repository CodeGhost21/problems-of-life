// Sponsorships and the site's numbers (docs/plans/growth.md in pol-golang-backend, section 5).

/** sponsor: $1,000 a month or $9,000 a year. title: the one title slot, a week at a time, paid once. */
export const plans = ["sponsor", "title"] as const;
export type Plan = (typeof plans)[number];

export const intervals = ["month", "year"] as const;
export type Interval = (typeof intervals)[number];

export const payWiths = ["card", "stablecoin"] as const;
/** Card is a subscription; stablecoin (USDC through Stripe) is one payment for a month or a year. */
export type PayWith = (typeof payWiths)[number];

/** One sponsor in the strip. */
export interface Sponsor {
  name: string;
  url: string;
  logoUrl: string | null;
  plan: "sponsor";
}

/** The title sponsor: "Presented by" on every page. */
export interface TitleSponsor {
  name: string;
  url: string;
  logoUrl: string | null;
}

/** GET /api/sponsors: the title sponsor (or null) and the others, oldest first. */
export interface SponsorList {
  title: TitleSponsor | null;
  sponsors: Sponsor[];
}

/** GET /api/sponsors/title: whether the title slot is free, and from when if not. */
export interface TitleSlot {
  available: boolean;
  /** When the current title's week runs out; null when free or while someone is paying for it. */
  availableFrom: string | null;
  priceCents: number;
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

/** POST /api/sponsors/checkout. The title is always interval "week". */
export interface SponsorCheckout {
  plan: Plan;
  interval: Interval | "week";
  payWith: PayWith;
  name: string;
  url: string;
  logoUrl?: string;
}
