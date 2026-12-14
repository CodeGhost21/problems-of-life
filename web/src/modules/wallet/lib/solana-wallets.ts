// Finding the browser's Solana wallets with the Wallet Standard (Phantom, Solflare, Backpack...): each
// wallet registers itself with getWallets() from @wallet-standard/app, now or later, and says which
// features and chains it has. Older wallets only set window.phantom.solana or window.solana.

/** The parts of a Wallet Standard wallet this site reads. @wallet-standard/base's Wallet fits it. */
export interface StandardWallet {
  readonly name: string;
  readonly icon: string;
  readonly chains: readonly string[];
  readonly features: Readonly<Record<string, unknown>>;
  readonly accounts: readonly unknown[];
}

/** What getWallets() returns, as far as this site uses it. */
export interface WalletRegistry {
  get(): readonly StandardWallet[];
  on(event: "register", listener: (...wallets: StandardWallet[]) => void): () => void;
}

/** A wallet injected the old way: window.phantom.solana or window.solana. */
export interface InjectedSolana {
  connect(): Promise<{ publicKey: { toString(): string } }>;
  signMessage(message: Uint8Array, display: "utf8"): Promise<{ signature: Uint8Array }>;
}

export interface SolanaWindow {
  phantom?: { solana?: unknown };
  solana?: unknown;
}

/** One Solana wallet the page can use, whichever way it was found. */
export interface SolanaWallet {
  /** The wallet's name for a standard wallet; "injected" for the window fallback. */
  id: string;
  /** Empty for the window fallback: the page says "Browser wallet". */
  name: string;
  /** A data: URI image, as the wallet sent it, or empty. */
  icon: string;
  /** True when the wallet has solana:signIn and signs the server's SIWS input itself. */
  canSignIn: boolean;
}

const MAINNET = "solana:mainnet";

const isSolanaWallet = (wallet: StandardWallet) =>
  "standard:connect" in wallet.features &&
  ("solana:signIn" in wallet.features || "solana:signMessage" in wallet.features) &&
  wallet.chains.includes(MAINNET);

const isInjected = (value: unknown): value is InjectedSolana => {
  const v = value as Partial<InjectedSolana> | null | undefined;
  return typeof v?.connect === "function" && typeof v.signMessage === "function";
};

function fromStandard(wallet: StandardWallet): SolanaWallet {
  return { id: wallet.name, name: wallet.name, icon: wallet.icon, canSignIn: "solana:signIn" in wallet.features };
}

function fromInjected(): SolanaWallet {
  return { id: "injected", name: "", icon: "", canSignIn: false };
}

/**
 * Every Solana mainnet wallet registered now or within `waitMs`, once each, in the order they came.
 * With none, the injected window wallet if there is one. Empty when the browser has no Solana wallet.
 */
export function discoverSolanaWallets(registry: WalletRegistry, win: SolanaWindow, waitMs = 300): Promise<SolanaWallet[]> {
  const found = new Map<StandardWallet, SolanaWallet>();
  const add = (...wallets: StandardWallet[]) => {
    for (const wallet of wallets) if (isSolanaWallet(wallet) && !found.has(wallet)) found.set(wallet, fromStandard(wallet));
  };
  add(...registry.get());
  const stop = registry.on("register", add);

  return new Promise((resolve) => {
    setTimeout(() => {
      stop();
      const wallets = [...found.values()];
      if (!wallets.length && isInjected(win.phantom?.solana ?? win.solana)) wallets.push(fromInjected());
      resolve(wallets);
    }, waitMs);
  });
}
