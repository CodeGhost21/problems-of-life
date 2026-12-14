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

/** The SIWS input the server sends for solana:signIn (docs/plans/siws.md in pol-golang-backend). */
export interface SiwsInput {
  domain: string;
  address: string;
  statement?: string;
  uri?: string;
  version?: string;
  chainId?: string;
  nonce?: string;
  issuedAt?: string;
  expirationTime?: string;
}

/** What a wallet hands back after signing: the exact bytes it signed and the ed25519 signature. */
export interface SignedProof {
  signedMessage: Uint8Array;
  signature: Uint8Array;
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
  /** Asks the wallet for an account and returns its base58 address. */
  connect(): Promise<string>;
  /** solana:signIn with the server's input; the wallet writes the SIWS text. Only when canSignIn. */
  signIn(input: SiwsInput): Promise<SignedProof>;
  /** Signs these exact bytes with the connected account. */
  signMessage(address: string, message: Uint8Array): Promise<SignedProof>;
}

interface StandardAccount {
  readonly address: string;
  readonly chains: readonly string[];
}
type ConnectFeature = { connect(): Promise<{ accounts: readonly StandardAccount[] }> };
type SignInFeature = { signIn(...inputs: SiwsInput[]): Promise<readonly SignedProof[]> };
type SignMessageFeature = { signMessage(...inputs: { account: StandardAccount; message: Uint8Array }[]): Promise<readonly SignedProof[]> };

const MAINNET = "solana:mainnet";

const isSolanaWallet = (wallet: StandardWallet) =>
  "standard:connect" in wallet.features &&
  ("solana:signIn" in wallet.features || "solana:signMessage" in wallet.features) &&
  wallet.chains.includes(MAINNET);

const isInjected = (value: unknown): value is InjectedSolana => {
  const v = value as Partial<InjectedSolana> | null | undefined;
  return typeof v?.connect === "function" && typeof v.signMessage === "function";
};

const noSignIn = () => Promise.reject(new Error("this wallet has no solana:signIn"));

function fromStandard(wallet: StandardWallet): SolanaWallet {
  const feature = <T>(name: string) => wallet.features[name] as T;
  const accounts = new Map<string, StandardAccount>();
  return {
    id: wallet.name,
    name: wallet.name,
    icon: wallet.icon,
    canSignIn: "solana:signIn" in wallet.features,
    async connect() {
      const { accounts: shared } = await feature<ConnectFeature>("standard:connect").connect();
      const account = shared.find((a) => a.chains.includes(MAINNET)) ?? shared[0];
      if (!account) throw new Error("the wallet shared no account");
      accounts.set(account.address, account);
      return account.address;
    },
    async signIn(input) {
      const [proof] = await feature<SignInFeature>("solana:signIn").signIn(input);
      return proof;
    },
    async signMessage(address, message) {
      const account = accounts.get(address);
      if (!account) throw new Error("connect before signing");
      const [proof] = await feature<SignMessageFeature>("solana:signMessage").signMessage({ account, message });
      return proof;
    },
  };
}

function fromInjected(provider: InjectedSolana): SolanaWallet {
  return {
    id: "injected",
    name: "",
    icon: "",
    canSignIn: false,
    connect: async () => (await provider.connect()).publicKey.toString(),
    signIn: noSignIn,
    signMessage: async (_address, message) => ({ signedMessage: message, signature: (await provider.signMessage(message, "utf8")).signature }),
  };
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
      const injected = win.phantom?.solana ?? win.solana;
      if (!wallets.length && isInjected(injected)) wallets.push(fromInjected(injected));
      resolve(wallets);
    }, waitMs);
  });
}
