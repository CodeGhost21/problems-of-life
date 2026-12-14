// The admin view (docs/plans/growth.md in pol-golang-backend, sections 3 and 4). Only for GitHub
// logins in ADMIN_GITHUB_LOGINS; the server checks every call.

export const payoutChains = ["base", "ethereum", "solana", "polygon"] as const;
export type PayoutChain = (typeof payoutChains)[number];

/** POST /api/admin/payouts */
export interface NewPayout {
  problemId: string;
  githubId: number;
  amountCents: number;
  token: "USDC";
  chain: PayoutChain;
}
