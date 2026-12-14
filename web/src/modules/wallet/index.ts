// Public surface of the wallet module: link a Solana wallet with Sign-In With Solana (Wallet Standard)
// or an Ethereum wallet by signing (EIP-6963, EIP-1193), TINY balance and boost, and the account's
// bounty payouts. No wallet library beyond @wallet-standard/app.
export { WalletPanel } from "./components/WalletPanel";
export { discoverWallets, type DiscoveredWallet, type Eip1193Provider } from "./lib/eip6963";
export { shortAddress } from "./lib/format";
export { linkSolanaWallet } from "./lib/link-solana-wallet";
export { linkWallet } from "./lib/link-wallet";
export { discoverSolanaWallets, type SolanaWallet } from "./lib/solana-wallets";
export type { Payout, PayoutStatus, Wallet } from "./types";
