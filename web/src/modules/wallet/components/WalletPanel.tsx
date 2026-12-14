import { useState } from "react";
import { Link } from "react-router";
import { useApiData, type ApiError } from "@/shared/api";
import { Button } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { discoverWallets, type DiscoveredWallet } from "../lib/eip6963";
import { formatTokenAmount } from "../lib/format";
import { linkWallet } from "../lib/link-wallet";
import { fetchMyWallet, refreshWallet, removeWallet } from "../lib/wallet-api";
import type { Wallet } from "../types";
import { PayoutsList } from "./PayoutsList";

interface WalletPanelProps {
  copy: Dictionary["wallet"];
  locale: string;
  /** The login page, coming back here. */
  loginHref: string;
  /** Finds the browser's wallets (EIP-6963, then window.ethereum). */
  discover?: () => Promise<DiscoveredWallet[]>;
}

type Busy = "none" | "finding" | "linking" | "refreshing" | "removing";
type Note = "none" | "noWallet" | "signIn" | keyof Dictionary["wallet"]["errors"];

const findWallets = () => discoverWallets(window);

/** Which line to show for a server refusal. Codes are not fixed by the contract, so status decides. */
function noteFor(error: ApiError, during: "link" | "refresh" | "remove"): Note {
  if (error.kind === "unauthorized") return "signIn";
  if (error.kind === "not_configured") return "off";
  if (error.kind !== "http") return "failed";
  if (during === "refresh" && error.status === 429) return "tooSoon";
  if (during === "link" && error.status === 409) return "taken";
  if (during === "link" && (error.status === 400 || error.code.includes("signature"))) return "signature";
  return "failed";
}

/**
 * Connect a browser wallet to the signed-in account by signing a message (no transaction), then see
 * its TINY balance, tier and points boost, and any bounty payouts.
 */
export function WalletPanel({ copy, locale, loginHref, discover = findWallets }: WalletPanelProps) {
  const [mine] = useApiData(fetchMyWallet, "wallet");
  const [changed, setChanged] = useState<Wallet | null>(null);
  const [choices, setChoices] = useState<DiscoveredWallet[]>([]);
  const [busy, setBusy] = useState<Busy>("none");
  const [note, setNote] = useState<Note>("none");

  if (mine.kind === "off") return <p className="text-muted-foreground">{copy.errors.off}</p>;
  if (mine.kind === "loading") return <p role="status" className="text-muted-foreground">{copy.checking}</p>;
  if (mine.kind === "error" && !changed) {
    if (mine.error.kind === "unauthorized") return <Link to={loginHref} className="underline underline-offset-4">{copy.signIn}</Link>;
    return <p className="text-muted-foreground">{copy.errors.unavailable}</p>;
  }
  const wallet = changed ?? (mine.kind === "ready" ? mine.data : { address: null });

  const link = async (chosen: DiscoveredWallet) => {
    setChoices([]);
    setBusy("linking");
    const result = await linkWallet(chosen.provider);
    setBusy("none");
    if (result.ok) {
      setChanged(result.wallet);
      setNote("none");
    } else if (result.reason === "api") setNote(noteFor(result.error, "link"));
    else setNote(result.reason === "rejected" ? "rejected" : "failed");
  };

  const connect = async () => {
    setNote("none");
    setBusy("finding");
    const wallets = await discover();
    setBusy("none");
    if (!wallets.length) setNote("noWallet");
    else if (wallets.length === 1) await link(wallets[0]);
    else setChoices(wallets);
  };

  const refresh = async () => {
    setBusy("refreshing");
    const result = await refreshWallet();
    setBusy("none");
    if (result.ok) {
      setChanged(result.data);
      setNote("none");
    } else setNote(noteFor(result.error, "refresh"));
  };

  const remove = async () => {
    setBusy("removing");
    const result = await removeWallet();
    setBusy("none");
    if (result.ok) {
      setChanged({ address: null });
      setNote("none");
    } else setNote(noteFor(result.error, "remove"));
  };

  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
  const number = new Intl.NumberFormat(locale);
  const working = busy !== "none";

  const connectButton = (label: string, variant: "default" | "outline") => (
    <Button type="button" variant={variant} onClick={connect} disabled={working}>
      {busy === "finding" || busy === "linking" ? copy.connecting : label}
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
            {connectButton(copy.replace, "outline")}
            <Button type="button" variant="destructive" onClick={remove} disabled={working}>{busy === "removing" ? copy.removing : copy.remove}</Button>
          </div>
        </section>
      ) : (
        <section className="rounded-lg border border-line bg-surface p-5 sm:p-6">
          <p className="text-muted-foreground">{copy.sign}</p>
          <div className="mt-5">{connectButton(copy.connect, "default")}</div>
        </section>
      )}

      {choices.length > 0 && (
        <section className="mt-6">
          <h2 className="font-semibold">{copy.choose}</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {choices.map((choice) => (
              <li key={choice.info.uuid}>
                <Button type="button" variant="outline" onClick={() => link(choice)}>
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
        {note === "signIn" && <Link to={loginHref} className="underline underline-offset-4">{copy.signIn}</Link>}
        {note !== "none" && note !== "noWallet" && note !== "signIn" && <p className="text-refuted">{copy.errors[note]}</p>}
      </div>

      <PayoutsList copy={copy.payouts} unavailable={copy.errors.unavailable} locale={locale} />
    </div>
  );
}
