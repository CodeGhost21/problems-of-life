// Wallets and TINY (docs/plans/growth.md in pol-golang-backend, section 6, and docs/plans/siws.md).
// A wallet only proves TINY holdings for the leaderboard boost; bounties are paid through Stripe.

/** GET /api/wallets/mine, and POST /api/wallets/verify and /refresh. `address` is null with no wallet. */
export interface Wallet {
  /** "solana" (TINY counts here) or "evm" (linked before payouts moved to Stripe; boost 1). Older servers send none: evm. */
  chain?: "solana" | "evm";
  /** Base58 for Solana, exactly as the wallet gave it; 0x hex for EVM. */
  address: string | null;
  chainId?: number;
  /** A decimal string, already divided by the token's decimals; null when it could not be read. */
  tinyBalance?: string | null;
  /** The TINY threshold reached, or null. */
  tier?: number | null;
  boost?: number;
  checkedAt?: string | null;
}
