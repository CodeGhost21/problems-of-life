import { useState, type FormEvent } from "react";
import type { Payout } from "@/modules/wallet";
import { dollarsToCents, formatCents, useApiData, type ApiError } from "@/shared/api";
import { Button } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { createPayout, fetchQueuedPayouts, markPayoutSent } from "../lib/admin-api";
import { payoutChains, type PayoutChain } from "../types";

interface PayoutQueueProps {
  copy: Dictionary["admin"];
  locale: string;
}

const field = "mt-1 h-10 w-full rounded-md border border-line bg-paper px-3";

/** Which line to show for a refused payout call. */
function errorText(copy: Dictionary["admin"], error: ApiError): string {
  if (error.kind === "http" && error.code === "no_wallet") return copy.errors.noWallet;
  if (error.kind === "http" && error.code === "over_pool") return copy.errors.overPool;
  if (error.kind === "http" && error.status === 400) return copy.errors.invalid;
  return copy.errors.failed;
}

/**
 * Bounty payouts: queue one for a winner, then mark it sent with the transaction hash once an admin
 * has sent the stablecoin by hand. The server holds no wallet key.
 */
export function PayoutQueue({ copy, locale }: PayoutQueueProps) {
  const [state] = useApiData(fetchQueuedPayouts, "payouts");
  const [added, setAdded] = useState<Payout[]>([]);
  const [sent, setSent] = useState<Set<string>>(new Set());
  const [hashes, setHashes] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ problemId: "", githubId: "", amount: "", chain: "solana" as PayoutChain });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  if (state.kind === "off" || state.kind === "loading") return null;
  const c = copy.payouts;
  const rows = [...(state.kind === "ready" ? state.data : []), ...added].filter((p) => !sent.has(p.id));

  const queue = async (event: FormEvent) => {
    event.preventDefault();
    const amountCents = dollarsToCents(form.amount);
    const githubId = Number(form.githubId);
    if (!form.problemId.trim() || !Number.isInteger(githubId) || githubId <= 0 || !amountCents) return setMessage(copy.errors.invalid);
    setBusy(true);
    const result = await createPayout({ problemId: form.problemId.trim(), githubId, amountCents, token: "USDC", chain: form.chain });
    setBusy(false);
    if (!result.ok) return setMessage(errorText(copy, result.error));
    setAdded((a) => [...a, result.data]);
    setMessage(c.queued);
  };

  const markSent = async (id: string) => {
    const txHash = (hashes[id] ?? "").trim();
    if (!txHash) return setMessage(copy.errors.invalid);
    setBusy(true);
    const result = await markPayoutSent(id, txHash);
    setBusy(false);
    if (!result.ok) return setMessage(errorText(copy, result.error));
    setSent((s) => new Set(s).add(id));
    setMessage(c.sent);
  };

  const input = (key: "problemId" | "githubId" | "amount", mode?: "numeric" | "decimal") => (
    <label className="text-sm">
      <span className="block text-muted-foreground">{c[key]}</span>
      <input name={key} inputMode={mode} value={form[key]} onChange={(event) => setForm((f) => ({ ...f, [key]: event.target.value }))} className={field} />
    </label>
  );

  return (
    <section>
      <h3 className="font-display text-lg font-bold">{c.title}</h3>
      {state.kind === "error" && <p className="mt-3 text-muted-foreground">{copy.errors.unavailable}</p>}
      {state.kind === "ready" && !rows.length && <p className="mt-3 text-muted-foreground">{c.empty}</p>}
      <ul className="mt-3 divide-y divide-line">
        {rows.map((payout) => (
          <li key={payout.id} className="space-y-2 py-4 text-sm">
            <p>
              <span className="font-mono">{payout.problemId}</span> · <span className="font-semibold tabular-nums">{formatCents(payout.amountCents, locale)}</span> {payout.token} · {payout.chain}
            </p>
            <p className="text-muted-foreground">{c.to} <span className="font-mono break-all">{payout.address}</span></p>
            <div className="flex flex-wrap items-end gap-2">
              <label className="min-w-48 flex-1">
                <span className="block text-muted-foreground">{c.txHash}</span>
                <input name="txHash" value={hashes[payout.id] ?? ""} onChange={(event) => setHashes((h) => ({ ...h, [payout.id]: event.target.value }))} className={`${field} font-mono`} />
              </label>
              <Button type="button" size="sm" disabled={busy} onClick={() => markSent(payout.id)}>{c.markSent}</Button>
            </div>
          </li>
        ))}
      </ul>

      <form data-form="payout" onSubmit={queue} noValidate className="mt-6 space-y-3 rounded-md bg-band p-4">
        <h4 className="font-semibold">{c.create}</h4>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {input("problemId")}
          {input("githubId", "numeric")}
          {input("amount", "decimal")}
          <label className="text-sm">
            <span className="block text-muted-foreground">{c.chain}</span>
            <select name="chain" value={form.chain} onChange={(event) => setForm((f) => ({ ...f, chain: event.target.value as PayoutChain }))} className={field}>
              {payoutChains.map((chain) => <option key={chain} value={chain}>{chain}</option>)}
            </select>
          </label>
        </div>
        <Button type="submit" size="sm" disabled={busy}>{c.submit}</Button>
      </form>
      <p aria-live="polite" className="mt-3 text-sm text-muted-foreground">{message}</p>
    </section>
  );
}
