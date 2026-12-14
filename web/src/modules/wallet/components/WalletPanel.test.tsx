// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { click, fakeApi, json, render, settle } from "@/shared/testing/render";
import type { DiscoveredWallet, Eip1193Provider } from "../lib/eip6963";
import { WalletPanel } from "./WalletPanel";

const address = "0x52908400098527886e0f7030069857d2e4169ee7";
const linked = { address, chainId: 8453, tinyBalance: "12500.5", tier: 10000, boost: 1.25, checkedAt: "2026-12-14T10:00:00.000Z" };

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

const panel = (discover: () => Promise<DiscoveredWallet[]>) => <WalletPanel copy={en.wallet} locale="en" loginHref="/en/login" discover={discover} />;

const linkRoutes = {
  "GET /api/payouts/mine": () => json(200, { payouts: [] }),
  "POST /api/wallets/challenge": () => json(200, { message: "sign in", nonce: "n" }),
  "POST /api/wallets/verify": () => json(200, linked),
};

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("WalletPanel", () => {
  it("connects the only wallet there is, then shows the balance, tier and boost", async () => {
    vi.stubGlobal("fetch", fakeApi({ ...linkRoutes, "GET /api/wallets/mine": () => json(200, { address: null }) }));
    const metamask = provider();
    const { container } = await render(panel(async () => [wallet("MetaMask", metamask)]));
    await settle();
    await click(byText(container, en.wallet.connect));
    await settle();
    expect(metamask.calls).toEqual(["eth_requestAccounts", "personal_sign"]);
    const text = container.textContent!;
    expect(text).toContain(address);
    expect(text).toContain("12,500.5");
    expect(text).toContain("10,000");
    expect(text).toContain("×1.25");
  });

  it("asks which wallet to use when there are several", async () => {
    vi.stubGlobal("fetch", fakeApi({ ...linkRoutes, "GET /api/wallets/mine": () => json(200, { address: null }) }));
    const rabby = provider();
    const { container } = await render(panel(async () => [wallet("MetaMask"), wallet("Rabby", rabby)]));
    await settle();
    await click(byText(container, en.wallet.connect));
    await settle();
    expect(container.textContent).toContain(en.wallet.choose);
    await click(byText(container, "Rabby"));
    await settle();
    expect(rabby.calls).toEqual(["eth_requestAccounts", "personal_sign"]);
    expect(container.textContent).toContain(address);
  });

  it("says so when the browser has no wallet", async () => {
    vi.stubGlobal("fetch", fakeApi({ ...linkRoutes, "GET /api/wallets/mine": () => json(200, { address: null }) }));
    const { container } = await render(panel(async () => []));
    await settle();
    await click(byText(container, en.wallet.connect));
    await settle();
    expect(container.textContent).toContain(en.wallet.noWallet);
  });

  it("says the request was cancelled when the person says no in the wallet", async () => {
    vi.stubGlobal("fetch", fakeApi({ ...linkRoutes, "GET /api/wallets/mine": () => json(200, { address: null }) }));
    const refusing: Eip1193Provider = { request: () => Promise.reject(Object.assign(new Error("no"), { code: 4001 })) };
    const { container } = await render(panel(async () => [wallet("MetaMask", refusing as Eip1193Provider & { calls: string[] })]));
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
