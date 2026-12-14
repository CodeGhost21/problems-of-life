import { describe, expect, it } from "vitest";
import { discoverSolanaWallets, type StandardWallet, type WalletRegistry } from "./solana-wallets";

const noop = async () => ({});

/** A Wallet Standard wallet with the given features and chains. */
function standardWallet(name: string, features: string[], chains = ["solana:mainnet", "solana:devnet"]): StandardWallet {
  return {
    name,
    icon: "data:image/svg+xml,<svg/>",
    chains,
    accounts: [],
    features: Object.fromEntries(features.map((f) => [f, { version: "1.0.0", connect: noop, signIn: noop, signMessage: noop }])),
  };
}

/** The registry getWallets() returns, with wallets already there and a way to register more. */
function fakeRegistry(initial: StandardWallet[] = []) {
  const wallets = [...initial];
  const listeners: ((...w: StandardWallet[]) => void)[] = [];
  const registry: WalletRegistry = {
    get: () => wallets,
    on: (_event, listener) => {
      listeners.push(listener);
      return () => listeners.splice(listeners.indexOf(listener), 1);
    },
  };
  const register = (...added: StandardWallet[]) => {
    wallets.push(...added);
    for (const listener of [...listeners]) listener(...added);
  };
  return { registry, register, listeners };
}

const injected = () => ({ connect: async () => ({ publicKey: { toString: () => "x" } }), signMessage: async () => ({ signature: new Uint8Array() }) });

describe("discoverSolanaWallets", () => {
  it("keeps wallets that connect, sign on Solana mainnet, and nothing else", async () => {
    const { registry } = fakeRegistry([
      standardWallet("Phantom", ["standard:connect", "solana:signIn", "solana:signMessage"]),
      standardWallet("Solflare", ["standard:connect", "solana:signMessage"]),
      standardWallet("SignOnly", ["solana:signMessage"]),
      standardWallet("NoSigning", ["standard:connect", "solana:signTransaction"]),
      standardWallet("Devnet", ["standard:connect", "solana:signMessage"], ["solana:devnet"]),
      standardWallet("Sui", ["standard:connect", "sui:signPersonalMessage"], ["sui:mainnet"]),
    ]);
    const found = await discoverSolanaWallets(registry, {}, 5);
    expect(found.map((w) => w.name)).toEqual(["Phantom", "Solflare"]);
    expect(found[0].canSignIn).toBe(true);
    expect(found[1].canSignIn).toBe(false);
    expect(found[0].icon).toBe("data:image/svg+xml,<svg/>");
  });

  it("adds a wallet that registers late, once, and stops listening", async () => {
    const backpack = standardWallet("Backpack", ["standard:connect", "solana:signMessage"]);
    const { registry, register, listeners } = fakeRegistry([standardWallet("Phantom", ["standard:connect", "solana:signIn"])]);
    setTimeout(() => register(backpack, standardWallet("Sui", ["standard:connect"], ["sui:mainnet"])), 5);
    setTimeout(() => register(backpack), 6);
    const found = await discoverSolanaWallets(registry, {}, 30);
    expect(found.map((w) => w.name)).toEqual(["Phantom", "Backpack"]);
    expect(listeners).toHaveLength(0);
  });

  it("falls back to window.phantom.solana, then window.solana, when no wallet registers", async () => {
    const phantom = injected();
    const plain = injected();
    const viaPhantom = await discoverSolanaWallets(fakeRegistry().registry, { phantom: { solana: phantom }, solana: plain }, 5);
    expect(viaPhantom).toHaveLength(1);
    expect(viaPhantom[0].id).toBe("injected");
    expect(viaPhantom[0].canSignIn).toBe(false);
    const viaSolana = await discoverSolanaWallets(fakeRegistry().registry, { solana: plain }, 5);
    expect(viaSolana).toHaveLength(1);
  });

  it("ignores the injected wallet when a standard wallet is there", async () => {
    const { registry } = fakeRegistry([standardWallet("Phantom", ["standard:connect", "solana:signIn"])]);
    const found = await discoverSolanaWallets(registry, { solana: injected() }, 5);
    expect(found.map((w) => w.name)).toEqual(["Phantom"]);
  });

  it("finds nothing when there is no Solana wallet", async () => {
    expect(await discoverSolanaWallets(fakeRegistry().registry, { solana: { connect: "no" } }, 5)).toEqual([]);
  });
});
