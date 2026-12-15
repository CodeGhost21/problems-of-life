// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { click, fakeApi, json, loadingView, neverAnswers, render, settle } from "@/shared/testing/render";
import type { SolanaWallet } from "../lib/solana-wallets";
import { WalletPanel } from "./WalletPanel";

const address = "0x52908400098527886e0f7030069857d2e4169ee7";
const solAddress = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const solLinked = { chain: "solana", address: solAddress, tinyBalance: "2500000.123456", tier: 1000000, boost: 2, checkedAt: "2026-12-14T10:00:00.000Z" };
const linked = { chain: "evm", address, chainId: 8453, tinyBalance: "12500.5", tier: 10000, boost: 1.25, checkedAt: "2026-12-14T10:00:00.000Z" };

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

const panel = (discoverSolana: () => Promise<SolanaWallet[]> = async () => []) => (
  <WalletPanel copy={en.wallet} locale="en" loginHref="/en/login" discoverSolana={discoverSolana} />
);

const linkRoutes = {
  "POST /api/wallets/challenge": (init: RequestInit | undefined) =>
    JSON.parse(String(init?.body)).chain === "solana"
      ? json(200, { chain: "solana", nonce: "n", input: { domain: "problemsoflife.xyz", address: solAddress }, message: "sign in" })
      : json(400, { error: "bad_chain" }),
  "POST /api/wallets/verify": () => json(200, solLinked),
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
    const { container } = await render(panel(async () => [phantom]));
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
    const { container } = await render(panel(async () => [solflare]));
    await settle();
    await click(byText(container, en.wallet.connect));
    await settle();
    expect(solflare.calls).toEqual(["connect", "signMessage"]);
    expect(container.textContent).toContain(solAddress);
  });

  it("asks which Solana wallet to use when there are several", async () => {
    vi.stubGlobal("fetch", fakeApi(notLinked));
    const backpack = solana("Backpack");
    const { container } = await render(panel(async () => [solana("Phantom"), backpack]));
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
    const { container } = await render(panel());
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
      const { container } = await render(panel(async () => [solana("Phantom")]));
      await settle();
      await click(byText(container, en.wallet.connect));
      await settle();
      expect(container.textContent).toContain(en.wallet.errors[note]);
    });
  }

  it("still names an Ethereum wallet linked before payouts moved to Stripe", async () => {
    vi.stubGlobal("fetch", fakeApi({ ...linkRoutes, "GET /api/wallets/mine": () => json(200, { ...linked, chain: undefined }) }));
    const { container } = await render(panel());
    await settle();
    expect(field(container, en.wallet.chain)).toBe(en.wallet.chains.evm);
  });

  it("explains the TINY tiers the server sends", async () => {
    vi.stubGlobal("fetch", fakeApi(notLinked));
    const { container } = await render(panel());
    await settle();
    expect(container.textContent).toContain(en.wallet.tiers.title);
    expect(container.textContent).toContain("250,000 TINY");
    expect(container.textContent).toContain("×4");
  });

  it("leaves the tiers out when the server cannot say them", async () => {
    vi.stubGlobal("fetch", fakeApi({ ...notLinked, "GET /api/wallets/tiers": () => json(503, { error: "not_configured", message: "" }) }));
    const { container } = await render(panel());
    await settle();
    expect(container.textContent).not.toContain(en.wallet.tiers.title);
  });

  it("says the request was cancelled when the person says no in the wallet", async () => {
    vi.stubGlobal("fetch", fakeApi(notLinked));
    const refusing = { ...solana("Phantom"), signIn: () => Promise.reject(Object.assign(new Error("no"), { code: 4001 })) };
    const { container } = await render(panel(async () => [refusing]));
    await settle();
    await click(byText(container, en.wallet.connect));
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
    const { container } = await render(panel());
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
    const { container } = await render(panel());
    await settle();
    await click(byText(container, en.wallet.remove));
    await settle();
    expect(container.textContent).not.toContain(address);
    expect(byText(container, en.wallet.connect)).not.toBeNull();
  });

  it("is for TINY only: no Ethereum connect and no payouts list", async () => {
    const fetch = fakeApi({ ...notLinked, "GET /api/wallets/mine": () => json(200, solLinked) });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(panel());
    await settle();
    const text = container.textContent!;
    expect(text).not.toMatch(/ethereum/i);
    expect(text).not.toMatch(/payout/i);
    expect(container.querySelector("table")).toBeNull();
    expect(fetch.mock.calls.some((c) => String(c[0]).includes("/api/payouts"))).toBe(false);
  });

  it("says wallets are off when the server has them off", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GET /api/wallets/mine": () => json(503, { error: "not_configured" }) }));
    const { container } = await render(panel());
    await settle();
    expect(container.textContent).toBe(en.wallet.errors.off);
  });
});

describe("WalletPanel while it loads", () => {
  it("shows the wallet box in outline, and the checking words only for screen readers", async () => {
    vi.stubGlobal("fetch", neverAnswers());
    const { container } = await render(<WalletPanel copy={en.wallet} locale="en" loginHref="/en/login" />);
    const view = loadingView(container);
    expect(view.skeletons).toBeGreaterThan(0);
    expect(view.status).toBe(en.wallet.checking);
    expect(view.statusHidden).toBe(true);
    expect(view.visibleText.trim()).toBe("");
  });
});
