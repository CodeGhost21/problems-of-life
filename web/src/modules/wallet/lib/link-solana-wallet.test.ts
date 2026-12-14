import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeApi, json } from "@/shared/testing/render";
import { linkSolanaWallet, toBase64 } from "./link-solana-wallet";
import { discoverSolanaWallets, type StandardWallet, type WalletRegistry } from "./solana-wallets";

const address = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const input = {
  domain: "problemsoflife.xyz",
  address,
  statement: "Link this wallet to your Problems of Life account.",
  uri: "https://problemsoflife.xyz",
  version: "1",
  chainId: "mainnet",
  nonce: "n1",
  issuedAt: "2026-12-14T10:00:00.000Z",
  expirationTime: "2026-12-14T10:10:00.000Z",
};
const message = `problemsoflife.xyz wants you to sign in with your Solana account:\n${address}\n\nNonce: n1`;
const challenge = { chain: "solana", nonce: "n1", input, message };
const linked = { chain: "solana", address, tinyBalance: "250000", tier: 100000, boost: 1.1, checkedAt: "2026-12-14T10:00:00.000Z" };
const account = { address, publicKey: new Uint8Array(32), chains: ["solana:mainnet"], features: ["solana:signIn", "solana:signMessage"] };
const walletSigned = new TextEncoder().encode("the text the wallet wrote");

/** A Wallet Standard wallet that approves everything and remembers what it was asked. */
function fakeStandardWallet(features: string[], fail: Record<string, () => Promise<never>> = {}) {
  const calls: { feature: string; args: unknown[] }[] = [];
  const answer = (feature: string, value: unknown) => async (...args: unknown[]) => {
    calls.push({ feature, args });
    if (fail[feature]) return fail[feature]();
    return value;
  };
  const all: Record<string, unknown> = {
    "standard:connect": { version: "1.0.0", connect: answer("standard:connect", { accounts: [account] }) },
    "solana:signIn": { version: "1.0.0", signIn: answer("solana:signIn", [{ account, signedMessage: walletSigned, signature: new Uint8Array([1, 2, 3]) }]) },
    "solana:signMessage": { version: "1.0.0", signMessage: answer("solana:signMessage", [{ signedMessage: new TextEncoder().encode(message), signature: new Uint8Array([4, 5, 6]) }]) },
  };
  const wallet: StandardWallet = { name: "Phantom", icon: "", chains: ["solana:mainnet"], accounts: [], features: Object.fromEntries(features.map((f) => [f, all[f]])) };
  return { wallet, calls };
}

const registry = (...wallets: StandardWallet[]): WalletRegistry => ({ get: () => wallets, on: () => () => {} });

async function only(wallet: StandardWallet) {
  const [found] = await discoverSolanaWallets(registry(wallet), {}, 0);
  return found;
}

const linkRoutes = () =>
  fakeApi({
    "POST /api/wallets/challenge": () => json(200, challenge),
    "POST /api/wallets/verify": () => json(200, linked),
  });

const bodies = (fetch: ReturnType<typeof fakeApi>) => fetch.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));

afterEach(() => vi.unstubAllGlobals());

describe("toBase64", () => {
  it("encodes bytes as standard base64 with padding", () => {
    expect(toBase64(new Uint8Array([1, 2, 3]))).toBe("AQID");
    expect(toBase64(new Uint8Array([255, 254]))).toBe("//4=");
    expect(toBase64(new TextEncoder().encode("é"))).toBe("w6k=");
  });
});

describe("linkSolanaWallet", () => {
  it("connects, gets a challenge for the address, signs in with the server's input and verifies", async () => {
    const fetch = linkRoutes();
    vi.stubGlobal("fetch", fetch);
    const { wallet, calls } = fakeStandardWallet(["standard:connect", "solana:signIn", "solana:signMessage"]);

    expect(await linkSolanaWallet(await only(wallet))).toEqual({ ok: true, wallet: linked });
    expect(calls.map((c) => c.feature)).toEqual(["standard:connect", "solana:signIn"]);
    expect(calls[1].args).toEqual([input]);
    expect(fetch.mock.calls.map(([url, init]) => [String(url), init?.credentials])).toEqual([
      ["/api/wallets/challenge", "same-origin"],
      ["/api/wallets/verify", "same-origin"],
    ]);
    expect(bodies(fetch)).toEqual([
      { chain: "solana", address },
      { chain: "solana", address, signedMessage: toBase64(walletSigned), signature: "AQID" },
    ]);
  });

  it("signs the server's message text when the wallet has no signIn", async () => {
    const fetch = linkRoutes();
    vi.stubGlobal("fetch", fetch);
    const { wallet, calls } = fakeStandardWallet(["standard:connect", "solana:signMessage"]);

    expect(await linkSolanaWallet(await only(wallet))).toEqual({ ok: true, wallet: linked });
    expect(calls.map((c) => c.feature)).toEqual(["standard:connect", "solana:signMessage"]);
    expect(calls[1].args).toEqual([{ account, message: new TextEncoder().encode(message) }]);
    expect(bodies(fetch)[1]).toEqual({ chain: "solana", address, signedMessage: toBase64(new TextEncoder().encode(message)), signature: "BAUG" });
  });

  it("uses window.solana's connect and signMessage when no wallet registers", async () => {
    const fetch = linkRoutes();
    vi.stubGlobal("fetch", fetch);
    const signed: unknown[][] = [];
    const solana = {
      connect: async () => ({ publicKey: { toString: () => address } }),
      signMessage: async (...args: unknown[]) => {
        signed.push(args);
        return { signature: new Uint8Array([7, 8, 9]) };
      },
    };
    const [found] = await discoverSolanaWallets(registry(), { phantom: { solana } }, 0);

    expect(await linkSolanaWallet(found)).toEqual({ ok: true, wallet: linked });
    expect(signed).toEqual([[new TextEncoder().encode(message), "utf8"]]);
    expect(bodies(fetch)[1]).toEqual({ chain: "solana", address, signedMessage: toBase64(new TextEncoder().encode(message)), signature: "BwgJ" });
  });

  it("stops quietly when the person cancels in the wallet", async () => {
    const fetch = linkRoutes();
    vi.stubGlobal("fetch", fetch);
    const { wallet } = fakeStandardWallet(["standard:connect", "solana:signIn"], {
      "solana:signIn": () => Promise.reject(Object.assign(new Error("User rejected the request."), { code: 4001 })),
    });
    expect(await linkSolanaWallet(await only(wallet))).toEqual({ ok: false, reason: "rejected" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("calls any other wallet failure a failure", async () => {
    const { wallet } = fakeStandardWallet(["standard:connect", "solana:signIn"], { "standard:connect": () => Promise.reject(new Error("locked")) });
    expect(await linkSolanaWallet(await only(wallet))).toEqual({ ok: false, reason: "wallet" });
  });

  it("passes on the server's refusal", async () => {
    vi.stubGlobal("fetch", fakeApi({
      "POST /api/wallets/challenge": () => json(200, challenge),
      "POST /api/wallets/verify": () => json(400, { error: "expired", message: "The challenge expired." }),
    }));
    const { wallet } = fakeStandardWallet(["standard:connect", "solana:signIn"]);
    expect(await linkSolanaWallet(await only(wallet))).toEqual({
      ok: false,
      reason: "api",
      error: { kind: "http", status: 400, code: "expired", message: "The challenge expired." },
    });
  });
});
