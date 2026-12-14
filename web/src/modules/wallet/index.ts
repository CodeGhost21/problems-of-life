// Public surface of the wallet module: link an Ethereum wallet by signing, TINY balance and boost,
// and the account's bounty payouts. No wallet library: EIP-6963 discovery and EIP-1193 calls.
export { WalletPanel } from "./components/WalletPanel";
export { discoverWallets, type DiscoveredWallet, type Eip1193Provider } from "./lib/eip6963";
export { shortAddress } from "./lib/format";
export { linkWallet } from "./lib/link-wallet";
export type { Payout, PayoutStatus, Wallet } from "./types";
