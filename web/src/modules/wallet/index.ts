// Public surface of the wallet module: link a Solana wallet with Sign-In With Solana (Wallet Standard)
// to show TINY holdings and the leaderboard boost. No wallet library beyond @wallet-standard/app.
// Bounties are paid through Stripe (the payouts module), not to a wallet.
export { WalletPanel } from "./components/WalletPanel";
export { shortAddress } from "./lib/format";
export { fetchTiers, type Tier, type Tiers } from "./lib/tiers";
export { linkSolanaWallet } from "./lib/link-solana-wallet";
export { discoverSolanaWallets, type SolanaWallet } from "./lib/solana-wallets";
export type { Wallet } from "./types";
