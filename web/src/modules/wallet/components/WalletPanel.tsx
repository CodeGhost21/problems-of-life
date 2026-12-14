import { getWallets } from "@wallet-standard/app";
import { useState } from "react";
import { Link } from "react-router";
import { useApiData } from "@/shared/api";
import { Button } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { discoverWallets, type DiscoveredWallet } from "../lib/eip6963";
import { formatTokenAmount } from "../lib/format";
import { linkSolanaWallet } from "../lib/link-solana-wallet";
import { linkWallet, type LinkResult } from "../lib/link-wallet";
import { discoverSolanaWallets, type SolanaWallet, type SolanaWindow } from "../lib/solana-wallets";
import { fetchTiers, tierLines } from "../lib/tiers";
import { fetchMyWallet, refreshWallet, removeWallet } from "../lib/wallet-api";
import { walletNote, type WalletNote } from "../lib/wallet-errors";
import type { Wallet } from "../types";
import { PayoutsList } from "./PayoutsList";

interface WalletPanelProps {
  copy: Dictionary["wallet"];
  locale: string;
  /** The login page, coming back here. */
  loginHref: string;
  /** Finds the browser's Solana wallets (Wallet Standard, then window.phantom.solana / window.solana). */
  discoverSolana?: () => Promise<SolanaWallet[]>;
  /** Finds the browser's Ethereum wallets (EIP-6963, then window.ethereum). */
  discoverEvm?: () => Promise<DiscoveredWallet[]>;
}

type Busy = "none" | "finding" | "linking" | "refreshing" | "removing";
type Chain = "solana" | "evm";
type Note = "none" | "noWallet" | "noEvmWallet" | WalletNote | keyof Dictionary["wallet"]["errors"];
type Choices = { chain: "solana"; wallets: SolanaWallet[] } | { chain: "evm"; wallets: DiscoveredWallet[] } | null;

const findSolanaWallets = () => discoverSolanaWallets(getWallets(), window as SolanaWindow);
const findEvmWallets = () => discoverWallets(window);

/**
 * Connect a browser wallet to the signed-in account by signing a message (no transaction): Solana
 * first (Sign-In With Solana, where TINY counts), Ethereum below for payouts only. Then see the TINY
 * balance, tier and points boost, and any bounty payouts.
 */
export function WalletPanel({ copy, locale, loginHref, discoverSolana = findSolanaWallets, discoverEvm = findEvmWallets }: WalletPanelProps) {
  const [mine] = useApiData(fetchMyWallet, "wallet");
  const [tiers] = useApiData(fetchTiers, "tiers");
  const [changed, setChanged] = useState<Wallet | null>(null);
  const [choices, setChoices] = useState<Choices>(null);
  const [busy, setBusy] = useState<Busy>("none");
  const [busyChain, setBusyChain] = useState<Chain>("solana");
  const [note, setNote] = useState<Note>("none");

  if (mine.kind === "off") return <p className="text-muted-foreground">{copy.errors.off}</p>;
  if (mine.kind === "loading") return <p role="status" className="text-muted-foreground">{copy.checking}</p>;
  if (mine.kind === "error" && !changed) {
    if (mine.error.kind === "unauthorized") return <Link to={loginHref} className="underline underline-offset-4">{copy.signIn}</Link>;
    return <p className="text-muted-foreground">{copy.errors.unavailable}</p>;
  }
  const wallet = changed ?? (mine.kind === "ready" ? mine.data : { address: null });

  const link = async (chain: Chain, run: () => Promise<LinkResult>) => {
    setChoices(null);
    setBusyChain(chain);
    setBusy("linking");
    const result = await run();
    setBusy("none");
    if (result.ok) {
      setChanged(result.wallet);
      setNote("none");
    } else if (result.reason === "api") setNote(walletNote(result.error, "link"));
    else setNote(result.reason === "rejected" ? "rejected" : "failed");
  };
  const linkSolana = (chosen: SolanaWallet) => link("solana", () => linkSolanaWallet(chosen));
  const linkEvm = (chosen: DiscoveredWallet) => link("evm", () => linkWallet(chosen.provider));

  const connectSolana = async () => {
    setNote("none");
    setChoices(null);
    setBusyChain("solana");
    setBusy("finding");
    const wallets = await discoverSolana();
    setBusy("none");
    if (!wallets.length) setNote("noWallet");
    else if (wallets.length === 1) await linkSolana(wallets[0]);
    else setChoices({ chain: "solana", wallets });
  };

  const connectEvm = async () => {
    setNote("none");
    setChoices(null);
    setBusyChain("evm");
    setBusy("finding");
    const wallets = await discoverEvm();
    setBusy("none");
    if (!wallets.length) setNote("noEvmWallet");
    else if (wallets.length === 1) await linkEvm(wallets[0]);
    else setChoices({ chain: "evm", wallets });
  };

  const refresh = async () => {
    setBusy("refreshing");
    const result = await refreshWallet();
    setBusy("none");
    if (result.ok) {
      setChanged(result.data);
      setNote("none");
    } else setNote(walletNote(result.error, "refresh"));
  };

  const remove = async () => {
    setBusy("removing");
    const result = await removeWallet();
    setBusy("none");
    if (result.ok) {
      setChanged({ address: null });
      setNote("none");
    } else setNote(walletNote(result.error, "remove"));
  };

  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
  const number = new Intl.NumberFormat(locale);
  const working = busy !== "none";
  const connecting = (chain: Chain) => (busy === "finding" || busy === "linking") && busyChain === chain;

  const solanaButton = (label: string, variant: "default" | "outline") => (
    <Button type="button" variant={variant} onClick={connectSolana} disabled={working}>
      {connecting("solana") ? copy.connecting : label}
    </Button>
  );

  return (
    <div className="max-w-2xl">
      {wallet.address ? (
        <section className="rounded-lg border border-line bg-surface p-5 sm:p-6">
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <dt className="text-sm text-muted-foreground">{copy.address}</dt>
              <dd className="mt-1 font-mono text-sm break-all">{wallet.address}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-sm text-muted-foreground">{copy.chain}</dt>
              <dd className="mt-1">{copy.chains[wallet.chain ?? "evm"]}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{copy.balance}</dt>
              <dd className="mt-1 font-display text-2xl font-bold tabular-nums">
                {wallet.tinyBalance != null ? formatTokenAmount(wallet.tinyBalance, locale) : <span className="font-sans text-base font-normal text-muted-foreground">{copy.noBalance}</span>}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{copy.tier}</dt>
              <dd className="mt-1 font-display text-2xl font-bold tabular-nums">
                {wallet.tier != null ? number.format(wallet.tier) : <span className="font-sans text-base font-normal text-muted-foreground">{copy.noTier}</span>}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{copy.boost}</dt>
              <dd className="mt-1 font-display text-2xl font-bold tabular-nums">×{number.format(wallet.boost ?? 1)}</dd>
            </div>
            {wallet.checkedAt && (
              <div className="self-end text-sm text-muted-foreground">{copy.checked.replace("{date}", date.format(new Date(wallet.checkedAt)))}</div>
            )}
          </dl>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={refresh} disabled={working}>{busy === "refreshing" ? copy.refreshing : copy.refresh}</Button>
            {solanaButton(copy.replace, "outline")}
            <Button type="button" variant="destructive" onClick={remove} disabled={working}>{busy === "removing" ? copy.removing : copy.remove}</Button>
          </div>
        </section>
      ) : (
        <section className="rounded-lg border border-line bg-surface p-5 sm:p-6">
          <p className="text-muted-foreground">{copy.sign}</p>
          <p className="mt-2 text-sm text-muted-foreground">{copy.solanaNote}</p>
          <div className="mt-5">{solanaButton(copy.connect, "default")}</div>
        </section>
      )}

      {choices && (
        <section className="mt-6">
          <h2 className="font-semibold">{copy.choose}</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {choices.chain === "solana"
              ? choices.wallets.map((choice) => (
                  <li key={choice.id}>
                    <Button type="button" variant="outline" onClick={() => linkSolana(choice)}>
                      {choice.icon.startsWith("data:image/") && <img src={choice.icon} alt="" className="size-5" />}
                      {choice.name || copy.injected}
                    </Button>
                  </li>
                ))
              : choices.wallets.map((choice) => (
                  <li key={choice.info.uuid}>
                    <Button type="button" variant="outline" onClick={() => linkEvm(choice)}>
                      {choice.info.icon.startsWith("data:image/") && <img src={choice.info.icon} alt="" className="size-5" />}
                      {choice.info.name || copy.injected}
                    </Button>
                  </li>
                ))}
          </ul>
        </section>
      )}

      <div aria-live="polite" className="mt-4">
        {note === "noWallet" && <p className="text-muted-foreground">{copy.noWallet}</p>}
        {note === "noEvmWallet" && <p className="text-muted-foreground">{copy.evm.noWallet}</p>}
        {note === "signIn" && <Link to={loginHref} className="underline underline-offset-4">{copy.signIn}</Link>}
        {note !== "none" && note !== "noWallet" && note !== "noEvmWallet" && note !== "signIn" && <p className="text-refuted">{copy.errors[note]}</p>}
      </div>

      {tiers.kind === "ready" && tiers.data.tiers.length > 0 && (
        <section className="mt-8">
          <h2 className="font-display text-xl font-bold">{copy.tiers.title}</h2>
          <p className="mt-2 text-muted-foreground">{copy.tiers.lede}</p>
          <ul className="mt-3 list-disc space-y-1 ps-5 tabular-nums">
            {tierLines(tiers.data.tiers, copy.tiers.line, locale).map((line) => <li key={line}>{line}</li>)}
          </ul>
          <p className="mt-3 text-sm text-muted-foreground">{copy.tiers.evm}</p>
        </section>
      )}

      <section className="mt-8 rounded-lg border border-line p-5 sm:p-6">
        <h2 className="font-semibold">{copy.evm.title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{copy.evm.note}</p>
        <div className="mt-4">
          <Button type="button" variant="outline" onClick={connectEvm} disabled={working}>
            {connecting("evm") ? copy.connecting : copy.evm.connect}
          </Button>
        </div>
      </section>

      <PayoutsList copy={copy.payouts} unavailable={copy.errors.unavailable} locale={locale} />
    </div>
  );
}
