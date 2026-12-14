// Bounties (docs/plans/growth.md in pol-golang-backend, section 1). Money is whole US cents.

export interface Funder {
  handle: string;
  amountCents: number;
  at: string;
}

/** GET /api/bounties?problemId= */
export interface BountyPool {
  problemId: string;
  totalCents: number;
  funders: Funder[];
}

/** Checkout limits the server enforces: $5 to $100,000. */
export const minBountyCents = 500;
export const maxBountyCents = 10_000_000;

export interface BountyCopy {
  title: string;
  total: string;
  none: string;
  funders: string;
  amount: string;
  add: string;
  adding: string;
  /** "{min}" and "{max}" are replaced with amounts. */
  range: string;
  signIn: string;
  failed: string;
  unavailable: string;
  note: string;
}
