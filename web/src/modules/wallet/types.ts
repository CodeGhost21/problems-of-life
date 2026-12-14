// Wallets, TINY and payouts (docs/plans/growth.md in pol-golang-backend, sections 4 and 6, and
// docs/plans/siws.md for Solana).

/** GET /api/wallets/mine, and POST /api/wallets/verify and /refresh. `address` is null with no wallet. */
export interface Wallet {
  /** "solana" (TINY counts here) or "evm" (payouts only, boost 1). Older servers send none: evm. */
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

export type PayoutStatus = "queued" | "sent" | "failed";

export interface Payout {
  id: string;
  problemId: string;
  amountCents: number;
  token: string;
  chain: string;
  address: string;
  status: PayoutStatus;
  txHash: string | null;
  createdAt: string;
  sentAt: string | null;
}
