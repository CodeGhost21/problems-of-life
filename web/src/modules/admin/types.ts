// The admin view (docs/plans/growth.md in pol-golang-backend, section 3, and docs/plans/stripe-payouts.md).
// Only for GitHub logins in ADMIN_GITHUB_LOGINS; the server checks every call.

/** POST /api/admin/payouts: the server sends a Stripe Transfer to the winner's payout account. */
export interface NewPayout {
  problemId: string;
  githubId: number;
  amountCents: number;
}

/** sent, failed, canceled or reversed; `queued` only on payouts made before Stripe. */
export type AdminPayoutStatus = "queued" | "sent" | "failed" | "canceled" | "reversed";

/** One item of GET /api/admin/payouts, with the winner's handle and their payout account's status. */
export interface AdminPayout {
  id: string;
  problemId: string;
  githubId: number;
  handle?: string | null;
  amountCents: number;
  status: AdminPayoutStatus;
  /** Stripe's error code when the transfer failed, e.g. balance_insufficient. */
  failure?: string | null;
  payoutAccountStatus?: "none" | "pending" | "enabled" | null;
  createdAt: string;
  sentAt: string | null;
}
