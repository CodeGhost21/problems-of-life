import { getWallets } from "@wallet-standard/app";
import { useState } from "react";
import { Link } from "react-router";
import { useApiData } from "@/shared/api";
import { Button, Skeleton } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { formatTokenAmount } from "../lib/format";
import { linkSolanaWallet } from "../lib/link-solana-wallet";
import { discoverSolanaWallets, type SolanaWallet, type SolanaWindow } from "../lib/solana-wallets";
import { fetchTiers, tierLines } from "../lib/tiers";
import { fetchMyWallet, refreshWallet, removeWallet } from "../lib/wallet-api";
import { walletNote, type WalletNote } from "../lib/wallet-errors";
import type { Wallet } from "../types";

interface WalletPanelProps {
  copy: Dictionary["wallet"];
  locale: string;
  /** The login page, coming back here. */
  loginHref: string;
  /** Finds the browser's Solana wallets (Wallet Standard, then window.phantom.solana / window.solana). */
  discoverSolana?: () => Promise<SolanaWallet[]>;
}

type Busy = "none" | "finding" | "linking" | "refreshing" | "removing";
type Note = "none" | "noWallet" | WalletNote | keyof Dictionary["wallet"]["errors"];

const findSolanaWallets = () => discoverSolanaWallets(getWallets(), window as SolanaWindow);

/**
 * Connect a Solana wallet to the signed-in account with Sign-In With Solana (a signed message, no
 * transaction), then see the TINY balance, tier and leaderboard boost. Bounties are paid through
 * Stripe, not to a wallet.
 */
export function WalletPanel({ copy, locale, loginHref, discoverSolana = findSolanaWallets }: WalletPanelProps) {
  const [mine] = useApiData(fetchMyWallet, "wallet");
  const [tiers] = useApiData(fetchTiers, "tiers");
  const [changed, setChanged] = useState<Wallet | null>(null);
  const [choices, setChoices] = useState<SolanaWallet[] | null>(null);
  const [busy, setBusy] = useState<Busy>("none");
  const [note, setNote] = useState<Note>("none");

  if (mine.kind === "off") return <p className="text-muted-foreground">{copy.errors.off}</p>;
  if (mine.kind === "loading") {
    // The wallet box in outline: two lines and a button.
    return (
      <div className="max-w-2xl" aria-busy>
        <p role="status" className="sr-only">{copy.checking}</p>
        <div className="rounded-lg border border-line bg-surface p-5 sm:p-6">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="mt-3 h-3.5 w-1/2" />
          <Skeleton className="mt-6 h-9 w-44" />
        </div>
      </div>
    );
  }
  if (mine.kind === "error" && !changed) {
    if (mine.error.kind === "unauthorized") return <Link to={loginHref} className="underline underline-offset-4">{copy.signIn}</Link>;
    return <p className="text-muted-foreground">{copy.errors.unavailable}</p>;
  }
  const wallet = changed ?? (mine.kind === "ready" ? mine.data : { address: null });

  const linkSolana = async (chosen: SolanaWallet) => {
    setChoices(null);
    setBusy("linking");
    const result = await linkSolanaWallet(chosen);
    setBusy("none");
    if (result.ok) {
      setChanged(result.wallet);
      setNote("none");
    } else if (result.reason === "api") setNote(walletNote(result.error, "link"));
    else setNote(result.reason === "rejected" ? "rejected" : "failed");
  };

  const connectSolana = async () => {
    setNote("none");
    setChoices(null);
    setBusy("finding");
    const wallets = await discoverSolana();
    setBusy("none");
    if (!wallets.length) setNote("noWallet");
    else if (wallets.length === 1) await linkSolana(wallets[0]);
    else setChoices(wallets);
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
  const connecting = busy === "finding" || busy === "linking";

  const solanaButton = (label: string, variant: "default" | "outline") => (
    <Button type="button" variant={variant} onClick={connectSolana} disabled={working}>
      {connecting ? copy.connecting : label}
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
            {choices.map((choice) => (
              <li key={choice.id}>
                <Button type="button" variant="outline" onClick={() => linkSolana(choice)}>
                  {choice.icon.startsWith("data:image/") && <img src={choice.icon} alt="" className="size-5" />}
                  {choice.name || copy.injected}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div aria-live="polite" className="mt-4">
        {note === "noWallet" && <p className="text-muted-foreground">{copy.noWallet}</p>}
        {note === "signIn" && <Link to={loginHref} className="underline underline-offset-4">{copy.signIn}</Link>}
        {note !== "none" && note !== "noWallet" && note !== "signIn" && <p className="text-refuted">{copy.errors[note]}</p>}
      </div>

      {tiers.kind === "ready" && tiers.data.tiers.length > 0 && (
        <section className="mt-8">
          <h2 className="font-display text-xl font-bold">{copy.tiers.title}</h2>
          <p className="mt-2 text-muted-foreground">{copy.tiers.lede}</p>
          <ul className="mt-3 list-disc space-y-1 ps-5 tabular-nums">
            {tierLines(tiers.data.tiers, copy.tiers.line, locale).map((line) => <li key={line}>{line}</li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
