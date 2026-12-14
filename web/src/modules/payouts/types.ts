// Bounty payouts through Stripe Connect (docs/plans/stripe-payouts.md in pol-golang-backend). A winner
// has a Stripe Express account; an award is a Stripe Transfer to it, and Stripe pays their bank.

/** GET /api/payouts/account. `none` until the solver starts setting up. */
export interface PayoutAccount {
  status: "none" | "pending" | "enabled";
  /** ISO 3166-1 alpha-2, chosen at setup; it can't change after. */
  country?: string | null;
  /** How many things Stripe still needs from the solver. */
  requirementsDue?: number;
}

/** sent, failed, canceled, reversed; `queued` only on payouts made before Stripe. */
export type PayoutStatus = "queued" | "sent" | "failed" | "canceled" | "reversed";

/** One item of GET /api/payouts/mine: no transfer ids, no failure details. */
export interface MyPayout {
  id: string;
  problemId: string;
  amountCents: number;
  currency?: string;
  status: PayoutStatus;
  createdAt: string;
  sentAt: string | null;
}
