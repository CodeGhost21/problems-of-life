// Finding the browser's Ethereum wallets without a library. EIP-6963: the page asks with
// "eip6963:requestProvider", and each wallet extension answers with "eip6963:announceProvider",
// carrying its name, icon and an EIP-1193 provider. Older wallets only set window.ethereum.

/** The one method of EIP-1193 this site uses. */
export interface Eip1193Provider {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
}

export interface WalletInfo {
  uuid: string;
  name: string;
  /** A data: URI image, as the wallet sent it. */
  icon: string;
  /** Reverse DNS, e.g. io.metamask. "injected" for the window.ethereum fallback. */
  rdns: string;
}

export interface DiscoveredWallet {
  info: WalletInfo;
  provider: Eip1193Provider;
}

type WalletWindow = EventTarget & { ethereum?: Eip1193Provider };

const isWallet = (detail: unknown): detail is DiscoveredWallet => {
  const d = detail as Partial<DiscoveredWallet> | null;
  return !!d && typeof d.info?.uuid === "string" && typeof d.provider?.request === "function";
};

/**
 * Every wallet that announces itself within `waitMs`, once each, in the order they answered. With
 * none, window.ethereum if there is one. Empty when the browser has no wallet.
 */
export function discoverWallets(win: WalletWindow, waitMs = 300): Promise<DiscoveredWallet[]> {
  const found = new Map<string, DiscoveredWallet>();
  const onAnnounce = (event: Event) => {
    const detail = (event as CustomEvent<unknown>).detail;
    if (isWallet(detail) && !found.has(detail.info.uuid)) found.set(detail.info.uuid, detail);
  };
  win.addEventListener("eip6963:announceProvider", onAnnounce);
  win.dispatchEvent(new Event("eip6963:requestProvider"));

  return new Promise((resolve) => {
    setTimeout(() => {
      win.removeEventListener("eip6963:announceProvider", onAnnounce);
      const wallets = [...found.values()];
      if (!wallets.length && typeof win.ethereum?.request === "function") {
        wallets.push({ info: { uuid: "injected", name: "", icon: "", rdns: "injected" }, provider: win.ethereum });
      }
      resolve(wallets);
    }, waitMs);
  });
}
