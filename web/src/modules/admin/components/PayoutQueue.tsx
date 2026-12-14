import { useState, type FormEvent } from "react";
import { dollarsToCents, formatCents, useApiData, type ApiError, type ApiResult } from "@/shared/api";
import { Badge, Button } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { cancelPayout, createPayout, fetchPayouts, retryPayout } from "../lib/admin-api";
import type { AdminPayout } from "../types";

interface PayoutQueueProps {
  copy: Dictionary["admin"];
  locale: string;
}

const field = "mt-1 h-10 w-full rounded-md border border-line bg-paper px-3";

/** Which line to show for a refused payout call. */
function errorText(copy: Dictionary["admin"], error: ApiError): string {
  if (error.kind === "http" && error.code === "no_payout_account") return copy.errors.noPayoutAccount;
  if (error.kind === "http" && error.code === "over_pool") return copy.errors.overPool;
  if (error.kind === "http" && error.status === 400) return copy.errors.invalid;
  return copy.errors.failed;
}

/**
 * Bounty payouts through Stripe: award one to a winner (the server sends a Stripe Transfer to their
 * payout account), and retry or cancel one that Stripe refused.
 */
export function PayoutQueue({ copy, locale }: PayoutQueueProps) {
  const [state] = useApiData(fetchPayouts, "payouts");
  const [changed, setChanged] = useState<Record<string, AdminPayout>>({});
  const [added, setAdded] = useState<AdminPayout[]>([]);
  const [form, setForm] = useState({ problemId: "", githubId: "", amount: "" });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  if (state.kind === "off" || state.kind === "loading") return null;
  const c = copy.payouts;
  const rows = [...added, ...(state.kind === "ready" ? state.data : [])].map((p) => changed[p.id] ?? p);

  const award = async (event: FormEvent) => {
    event.preventDefault();
    const amountCents = dollarsToCents(form.amount);
    const githubId = Number(form.githubId);
    if (!form.problemId.trim() || !Number.isInteger(githubId) || githubId <= 0 || !amountCents) return setMessage(copy.errors.invalid);
    setBusy(true);
    const result = await createPayout({ problemId: form.problemId.trim(), githubId, amountCents });
    setBusy(false);
    if (!result.ok) return setMessage(errorText(copy, result.error));
    setAdded((a) => [result.data, ...a]);
    setMessage(c.created);
  };

  const act = async (request: () => Promise<ApiResult<AdminPayout>>, done: string) => {
    setBusy(true);
    const result = await request();
    setBusy(false);
    if (!result.ok) return setMessage(errorText(copy, result.error));
    setChanged((all) => ({ ...all, [result.data.id]: result.data }));
    setMessage(done);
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
      <p className="mt-1 text-sm text-muted-foreground">{c.note}</p>
      {state.kind === "error" && <p className="mt-3 text-muted-foreground">{copy.errors.unavailable}</p>}
      {state.kind === "ready" && !rows.length && <p className="mt-3 text-muted-foreground">{c.empty}</p>}
      <ul className="mt-3 divide-y divide-line">
        {rows.map((payout) => (
          <li key={payout.id} data-payout={payout.id} className="space-y-1 py-4 text-sm">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-mono">{payout.problemId}</span>
              <span className="font-semibold tabular-nums">{formatCents(payout.amountCents, locale)}</span>
              <Badge variant="outline" className="rounded-sm">{c.statuses[payout.status] ?? payout.status}</Badge>
            </p>
            <p className="text-muted-foreground">
              {payout.handle ? c.winner.replace("{handle}", payout.handle) : c.winnerId.replace("{id}", String(payout.githubId))}
              {payout.payoutAccountStatus && <> · {c.account.replace("{status}", c.accounts[payout.payoutAccountStatus])}</>}
            </p>
            {payout.status === "failed" && (
              <>
                {payout.failure && <p className="text-refuted">{c.failure.replace("{code}", payout.failure)}</p>}
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button type="button" size="sm" disabled={busy} onClick={() => act(() => retryPayout(payout.id), c.retried)}>{c.retry}</Button>
                  <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => act(() => cancelPayout(payout.id), c.canceled)}>{c.cancel}</Button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>

      <form data-form="payout" onSubmit={award} noValidate className="mt-6 space-y-3 rounded-md bg-band p-4">
        <h4 className="font-semibold">{c.create}</h4>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {input("problemId")}
          {input("githubId", "numeric")}
          {input("amount", "decimal")}
        </div>
        <Button type="submit" size="sm" disabled={busy}>{c.submit}</Button>
      </form>
      <p aria-live="polite" className="mt-3 text-sm text-muted-foreground">{message}</p>
    </section>
  );
}
