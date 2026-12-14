import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeApi, json } from "@/shared/testing/render";
import type { Eip1193Provider } from "./eip6963";
import { linkWallet, utf8ToHex } from "./link-wallet";

const address = "0x52908400098527886E0F7030069857D2E4169EE7";
const message = "problemsoflife.xyz wants you to sign in with your Ethereum account:\n" + address;

/** A wallet that approves everything and remembers what it was asked. */
function fakeProvider(overrides: Record<string, () => unknown> = {}) {
  const calls: { method: string; params?: unknown[] }[] = [];
  const provider: Eip1193Provider = {
    request: async (args) => {
      calls.push(args);
      const override = overrides[args.method];
      if (override) return override();
      if (args.method === "eth_requestAccounts") return [address];
      if (args.method === "personal_sign") return "0xsig";
      throw new Error(`unexpected ${args.method}`);
    },
  };
  return { provider, calls };
}

afterEach(() => vi.unstubAllGlobals());

describe("utf8ToHex", () => {
  it("encodes text as 0x hex of its UTF-8 bytes", () => {
    expect(utf8ToHex("Hi é")).toBe("0x4869" + "20" + "c3a9");
  });
});

describe("linkWallet", () => {
  it("asks for the account, signs the server's challenge and verifies it", async () => {
    const wallet = { address: address.toLowerCase(), chainId: 8453, tinyBalance: "1500", tier: 1000, boost: 1.1, checkedAt: "2026-12-14T10:00:00.000Z" };
    const fetch = fakeApi({
      "POST /api/wallets/challenge": () => json(200, { message, nonce: "n1" }),
      "POST /api/wallets/verify": () => json(200, wallet),
    });
    vi.stubGlobal("fetch", fetch);
    const { provider, calls } = fakeProvider();

    expect(await linkWallet(provider)).toEqual({ ok: true, wallet });
    expect(calls.map((c) => c.method)).toEqual(["eth_requestAccounts", "personal_sign"]);
    expect(calls[1].params).toEqual([utf8ToHex(message), address]);
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({ address });
    expect(JSON.parse(String(fetch.mock.calls[1][1]?.body))).toEqual({ address, signature: "0xsig" });
  });

  it("stops quietly when the person cancels in the wallet", async () => {
    const fetch = fakeApi({ "POST /api/wallets/challenge": () => json(200, { message, nonce: "n1" }) });
    vi.stubGlobal("fetch", fetch);
    const { provider } = fakeProvider({ personal_sign: () => Promise.reject(Object.assign(new Error("User rejected"), { code: 4001 })) });
    expect(await linkWallet(provider)).toEqual({ ok: false, reason: "rejected" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("stops when the wallet shares no account", async () => {
    const { provider } = fakeProvider({ eth_requestAccounts: () => [] });
    expect(await linkWallet(provider)).toEqual({ ok: false, reason: "rejected" });
  });

  it("passes on the server's refusal", async () => {
    vi.stubGlobal("fetch", fakeApi({
      "POST /api/wallets/challenge": () => json(200, { message, nonce: "n1" }),
      "POST /api/wallets/verify": () => json(409, { error: "wallet_taken", message: "Linked to another account." }),
    }));
    const { provider } = fakeProvider();
    expect(await linkWallet(provider)).toEqual({
      ok: false,
      reason: "api",
      error: { kind: "http", status: 409, code: "wallet_taken", message: "Linked to another account." },
    });
  });

  it("calls any other wallet failure a failure", async () => {
    const { provider } = fakeProvider({ eth_requestAccounts: () => Promise.reject(new Error("locked")) });
    expect(await linkWallet(provider)).toEqual({ ok: false, reason: "wallet" });
  });
});
