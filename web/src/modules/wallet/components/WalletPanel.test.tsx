// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { click, fakeApi, json, render, settle } from "@/shared/testing/render";
import type { DiscoveredWallet, Eip1193Provider } from "../lib/eip6963";
import type { SolanaWallet } from "../lib/solana-wallets";
import { WalletPanel } from "./WalletPanel";

const address = "0x52908400098527886e0f7030069857d2e4169ee7";
const solAddress = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const solLinked = { chain: "solana", address: solAddress, tinyBalance: "2500000.123456", tier: 1000000, boost: 2, checkedAt: "2026-12-14T10:00:00.000Z" };
const linked = { chain: "evm", address, chainId: 8453, tinyBalance: "12500.5", tier: 10000, boost: 1.25, checkedAt: "2026-12-14T10:00:00.000Z" };

const provider = (): Eip1193Provider & { calls: string[] } => {
  const calls: string[] = [];
  return {
    calls,
    request: async ({ method }) => {
      calls.push(method);
      return method === "eth_requestAccounts" ? [address] : "0xsig";
    },
  };
};
const wallet = (name: string, p = provider()): DiscoveredWallet => ({ info: { uuid: name, name, icon: "", rdns: `x.${name}` }, provider: p });

const byText = (root: HTMLElement, text: string) =>
  [...root.querySelectorAll<HTMLElement>("button")].find((b) => b.textContent?.trim() === text) ?? null;

/** A Solana wallet that approves everything and remembers what it was asked. */
const solana = (name: string, canSignIn = true): SolanaWallet & { calls: string[] } => {
  const calls: string[] = [];
  const proof = { signedMessage: new Uint8Array([1]), signature: new Uint8Array([2]) };
  return {
    calls,
    id: name,
    name,
    icon: "",
    canSignIn,
    connect: async () => (calls.push("connect"), solAddress),
    signIn: async () => (calls.push("signIn"), proof),
    signMessage: async () => (calls.push("signMessage"), proof),
  };
};

/** The value beside a label in the wallet's details. */
const field = (root: HTMLElement, label: string) =>
  [...root.querySelectorAll("dt")].find((dt) => dt.textContent === label)?.nextElementSibling?.textContent ?? null;

const panel = (discoverEvm: () => Promise<DiscoveredWallet[]>, discoverSolana: () => Promise<SolanaWallet[]> = async () => []) => (
  <WalletPanel copy={en.wallet} locale="en" loginHref="/en/login" discoverEvm={discoverEvm} discoverSolana={discoverSolana} />
);

const linkRoutes = {
  "GET /api/payouts/mine": () => json(200, { payouts: [] }),
  "POST /api/wallets/challenge": (init: RequestInit | undefined) =>
    JSON.parse(String(init?.body)).chain === "solana"
      ? json(200, { chain: "solana", nonce: "n", input: { domain: "problemsoflife.xyz", address: solAddress }, message: "sign in" })
      : json(200, { message: "sign in", nonce: "n" }),
  "POST /api/wallets/verify": (init: RequestInit | undefined) => json(200, JSON.parse(String(init?.body)).chain === "solana" ? solLinked : linked),
};

const serverTiers = { chain: "solana", token: "mint", tiers: [{ min: 250_000, boost: 1.5 }, { min: 5_000_000, boost: 4 }] };
const notLinked = {
  ...linkRoutes,
  "GET /api/wallets/mine": () => json(200, { address: null }),
  "GET /api/wallets/tiers": () => json(200, serverTiers),
};

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("WalletPanel", () => {
  it("connects the only Solana wallet there is with signIn, then shows the chain, balance, tier and boost", async () => {
    vi.stubGlobal("fetch", fakeApi(notLinked));
    const phantom = solana("Phantom");
    const { container } = await render(panel(async () => [], async () => [phantom]));
    await settle();
    await click(byText(container, en.wallet.connect));
    await settle();
    expect(phantom.calls).toEqual(["connect", "signIn"]);
    const text = container.textContent!;
    expect(text).toContain(solAddress);
    expect(field(container, en.wallet.chain)).toBe(en.wallet.chains.solana);
    expect(text).toContain("2,500,000.12");
    expect(text).toContain("1,000,000");
    expect(text).toContain("×2");
  });

  it("signs the message text with a Solana wallet that has no signIn", async () => {
    vi.stubGlobal("fetch", fakeApi(notLinked));
    const solflare = solana("Solflare", false);
    const { container } = await render(panel(async () => [], async () => [solflare]));
    await settle();
    await click(byText(container, en.wallet.connect));
    await settle();
    expect(solflare.calls).toEqual(["connect", "signMessage"]);
    expect(container.textContent).toContain(solAddress);
  });

  it("asks which Solana wallet to use when there are several", async () => {
    vi.stubGlobal("fetch", fakeApi(notLinked));
    const backpack = solana("Backpack");
    const { container } = await render(panel(async () => [], async () => [solana("Phantom"), backpack]));
    await settle();
    await click(byText(container, en.wallet.connect));
    await settle();
    expect(container.textContent).toContain(en.wallet.choose);
    await click(byText(container, "Backpack"));
    await settle();
    expect(backpack.calls).toEqual(["connect", "signIn"]);
    expect(container.textContent).toContain(solAddress);
  });

  it("says so when the browser has no Solana wallet", async () => {
    vi.stubGlobal("fetch", fakeApi(notLinked));
    const { container } = await render(panel(async () => [], async () => []));
    await settle();
    await click(byText(container, en.wallet.connect));
    await settle();
    expect(container.textContent).toContain(en.wallet.noWallet);
  });

  for (const [status, code, note] of [
    [409, "wallet_taken", "taken"],
    [400, "bad_signature", "signature"],
    [400, "bad_message", "badMessage"],
    [400, "expired", "expired"],
  ] as const) {
    it(`says why when verify answers ${status} ${code}`, async () => {
      vi.stubGlobal("fetch", fakeApi({ ...notLinked, "POST /api/wallets/verify": () => json(status, { error: code, message: "" }) }));
      const { container } = await render(panel(async () => [], async () => [solana("Phantom")]));
      await settle();
      await click(byText(container, en.wallet.connect));
      await settle();
      expect(container.textContent).toContain(en.wallet.errors[note]);
    });
  }

  it("names the chain of a linked wallet, Ethereum when an older server sends none", async () => {
    vi.stubGlobal("fetch", fakeApi({ ...linkRoutes, "GET /api/wallets/mine": () => json(200, { ...linked, chain: undefined }) }));
    const { container } = await render(panel(async () => []));
    await settle();
    expect(field(container, en.wallet.chain)).toBe(en.wallet.chains.evm);
  });

  it("explains the TINY tiers the server sends", async () => {
    vi.stubGlobal("fetch", fakeApi(notLinked));
    const { container } = await render(panel(async () => []));
    await settle();
    expect(container.textContent).toContain(en.wallet.tiers.title);
    expect(container.textContent).toContain("250,000 TINY");
    expect(container.textContent).toContain("×4");
  });

  it("leaves the tiers out when the server cannot say them", async () => {
    vi.stubGlobal("fetch", fakeApi({ ...notLinked, "GET /api/wallets/tiers": () => json(503, { error: "not_configured", message: "" }) }));
    const { container } = await render(panel(async () => []));
    await settle();
    expect(container.textContent).not.toContain(en.wallet.tiers.title);
  });

  it("connects the only Ethereum wallet there is, then shows the balance, tier and boost", async () => {
    vi.stubGlobal("fetch", fakeApi(notLinked));
    const metamask = provider();
    const { container } = await render(panel(async () => [wallet("MetaMask", metamask)]));
    await settle();
    await click(byText(container, en.wallet.evm.connect));
    await settle();
    expect(metamask.calls).toEqual(["eth_requestAccounts", "personal_sign"]);
    const text = container.textContent!;
    expect(text).toContain(address);
    expect(text).toContain("12,500.5");
    expect(text).toContain("10,000");
    expect(text).toContain("×1.25");
  });

  it("asks which Ethereum wallet to use when there are several", async () => {
    vi.stubGlobal("fetch", fakeApi(notLinked));
    const rabby = provider();
    const { container } = await render(panel(async () => [wallet("MetaMask"), wallet("Rabby", rabby)]));
    await settle();
    await click(byText(container, en.wallet.evm.connect));
    await settle();
    expect(container.textContent).toContain(en.wallet.choose);
    await click(byText(container, "Rabby"));
    await settle();
    expect(rabby.calls).toEqual(["eth_requestAccounts", "personal_sign"]);
    expect(container.textContent).toContain(address);
  });

  it("says so when the browser has no Ethereum wallet", async () => {
    vi.stubGlobal("fetch", fakeApi(notLinked));
    const { container } = await render(panel(async () => []));
    await settle();
    await click(byText(container, en.wallet.evm.connect));
    await settle();
    expect(container.textContent).toContain(en.wallet.evm.noWallet);
  });

  it("says the request was cancelled when the person says no in the wallet", async () => {
    vi.stubGlobal("fetch", fakeApi(notLinked));
    const refusing: Eip1193Provider = { request: () => Promise.reject(Object.assign(new Error("no"), { code: 4001 })) };
    const { container } = await render(panel(async () => [wallet("MetaMask", refusing as Eip1193Provider & { calls: string[] })]));
    await settle();
    await click(byText(container, en.wallet.evm.connect));
    await settle();
    expect(container.textContent).toContain(en.wallet.errors.rejected);
  });

  it("checks the balance again, and says when that was too soon", async () => {
    let refreshes = 0;
    vi.stubGlobal("fetch", fakeApi({
      ...linkRoutes,
      "GET /api/wallets/mine": () => json(200, linked),
      "POST /api/wallets/refresh": () =>
        ++refreshes === 1 ? json(200, { ...linked, tinyBalance: "200000", tier: 100000, boost: 1.5 }) : json(429, { error: "rate_limited" }, { "retry-after": "60" }),
    }));
    const { container } = await render(panel(async () => []));
    await settle();
    await click(byText(container, en.wallet.refresh));
    await settle();
    expect(container.textContent).toContain("200,000");
    expect(container.textContent).toContain("×1.5");
    await click(byText(container, en.wallet.refresh));
    await settle();
    expect(container.textContent).toContain(en.wallet.errors.tooSoon);
  });

  it("removes the wallet", async () => {
    vi.stubGlobal("fetch", fakeApi({ ...linkRoutes, "GET /api/wallets/mine": () => json(200, linked), "POST /api/wallets/remove": () => json(200, { ok: true }) }));
    const { container } = await render(panel(async () => []));
    await settle();
    await click(byText(container, en.wallet.remove));
    await settle();
    expect(container.textContent).not.toContain(address);
    expect(byText(container, en.wallet.connect)).not.toBeNull();
  });

  it("lists payouts", async () => {
    vi.stubGlobal("fetch", fakeApi({
      ...linkRoutes,
      "GET /api/wallets/mine": () => json(200, linked),
      "GET /api/payouts/mine": () => json(200, { payouts: [{ id: "po1", problemId: "three-bodies", amountCents: 50_000, token: "USDC", chain: "base", address, status: "sent", txHash: "0xabc", createdAt: "2026-12-14T10:00:00.000Z", sentAt: "2026-12-14T11:00:00.000Z" }] }),
    }));
    const { container } = await render(panel(async () => []));
    await settle();
    const row = container.querySelector("tbody tr")!.textContent!;
    expect(row).toContain("three-bodies");
    expect(row).toContain("$500");
    expect(row).toContain("USDC");
    expect(row).toContain(en.wallet.payouts.statuses.sent);
    expect(row).toContain("0xabc");
  });

  it("says wallets are off when the server has them off", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GET /api/wallets/mine": () => json(503, { error: "not_configured" }), "GET /api/payouts/mine": () => json(503, { error: "not_configured" }) }));
    const { container } = await render(panel(async () => []));
    await settle();
    expect(container.textContent).toBe(en.wallet.errors.off);
  });
});
