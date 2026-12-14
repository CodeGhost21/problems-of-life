import { describe, expect, it } from "vitest";
import { discoverWallets, type Eip1193Provider } from "./eip6963";

const provider = (): Eip1193Provider => ({ request: async () => null });

/** A window where each listed wallet answers eip6963:requestProvider, as browser extensions do. */
function fakeWindow(wallets: { uuid: string; name: string; rdns: string }[], ethereum?: Eip1193Provider) {
  const win = Object.assign(new EventTarget(), { ethereum });
  win.addEventListener("eip6963:requestProvider", () => {
    for (const info of wallets) {
      win.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: Object.freeze({ info: { ...info, icon: "data:image/svg+xml,<svg/>" }, provider: provider() }) }));
    }
  });
  return win;
}

describe("discoverWallets", () => {
  it("collects every wallet that announces itself, once each", async () => {
    const win = fakeWindow([
      { uuid: "1", name: "MetaMask", rdns: "io.metamask" },
      { uuid: "2", name: "Rabby", rdns: "io.rabby" },
      { uuid: "1", name: "MetaMask", rdns: "io.metamask" },
    ]);
    const found = await discoverWallets(win, 10);
    expect(found.map((w) => w.info.name)).toEqual(["MetaMask", "Rabby"]);
    expect(typeof found[0].provider.request).toBe("function");
  });

  it("keeps a wallet that announces late, before the wait is over", async () => {
    const win = Object.assign(new EventTarget(), { ethereum: undefined });
    setTimeout(() => win.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: { info: { uuid: "9", name: "Late", rdns: "x.late", icon: "" }, provider: provider() } })), 5);
    expect((await discoverWallets(win, 30)).map((w) => w.info.name)).toEqual(["Late"]);
  });

  it("falls back to window.ethereum when no wallet announces", async () => {
    const injected = provider();
    const found = await discoverWallets(fakeWindow([], injected), 10);
    expect(found).toHaveLength(1);
    expect(found[0].provider).toBe(injected);
    expect(found[0].info.rdns).toBe("injected");
  });

  it("finds nothing when there is no wallet at all", async () => {
    expect(await discoverWallets(fakeWindow([]), 10)).toEqual([]);
  });

  it("ignores announcements that are not wallets", async () => {
    const win = Object.assign(new EventTarget(), { ethereum: undefined });
    win.addEventListener("eip6963:requestProvider", () => {
      win.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: { info: { uuid: "x" } } }));
      win.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: null }));
    });
    expect(await discoverWallets(win, 10)).toEqual([]);
  });
});
