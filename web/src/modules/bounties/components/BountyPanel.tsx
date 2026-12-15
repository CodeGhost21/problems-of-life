import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { Button, Skeleton } from "@/shared/design-system";
import { FinalPaymentsNote, type FinalPaymentsCopy } from "@/modules/legal";
import { httpsUrl, dollarsToCents, formatCents } from "@/shared/api";
import { BountyDocument, fieldState, useQuery } from "@/shared/graphql";
import { startBountyCheckout } from "../lib/bounties-api";
import { maxBountyCents, minBountyCents, type BountyCopy } from "../types";

interface BountyPanelProps {
  problemId: string;
  locale: string;
  copy: BountyCopy;
  /** "All payments are final and non-refundable. See the Terms." */
  legal: FinalPaymentsCopy;
  /** The login page, coming back here. */
  loginHref: string;
  /** The Terms of Service page. */
  termsHref: string;
  /** Sends the browser to Stripe Checkout. */
  redirect?: (url: string) => void;
}

type Note = { kind: "none" } | { kind: "range" } | { kind: "signIn" } | { kind: "failed" };

const goTo = (url: string) => window.location.assign(url);

/**
 * A problem's bounty: the funded pool, who put it there, and a form to add to it through Stripe
 * Checkout. Hidden when bounties are off on the server.
 */
export function BountyPanel({ problemId, locale, copy, legal, loginHref, termsHref, redirect = goTo }: BountyPanelProps) {
  // A page whose own query holds the pool primes BountyDocument, so this asks nothing there.
  const pool = fieldState(useQuery(BountyDocument, { problemId }), (d) => d.bounty, "bounty");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState<Note>({ kind: "none" });
  const [sending, setSending] = useState(false);

  if (pool.kind === "off") return null;
  if (pool.kind === "loading") {
    // The panel in outline while the pool loads: its heading, the total, and the form below it.
    return (
      <section aria-labelledby={`bounty-${problemId}`} aria-busy className="rounded-lg border border-line bg-surface p-5">
        <p role="status" className="sr-only">{copy.title}</p>
        <h2 id={`bounty-${problemId}`} className="font-display text-lg font-bold">{copy.title}</h2>
        <Skeleton className="mt-2 h-3.5 w-24" />
        <Skeleton className="mt-2 h-8 w-32" />
        <Skeleton className="mt-5 h-3.5 w-28" />
        <div className="mt-2 flex gap-2">
          <Skeleton className="h-11 flex-1" />
          <Skeleton className="h-11 w-20" />
        </div>
        <Skeleton className="mt-2 h-3 w-full" />
        <Skeleton className="mt-1.5 h-3 w-4/5" />
      </section>
    );
  }
  if (pool.kind === "error") return <p className="text-sm text-muted-foreground">{copy.unavailable}</p>;

  const { totalCents } = pool.data;
  const funders = pool.data.funders ?? [];
  const money = (cents: number) => formatCents(cents, locale);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const cents = dollarsToCents(amount);
    if (cents === null || cents < minBountyCents || cents > maxBountyCents) {
      setNote({ kind: "range" });
      return;
    }
    setSending(true);
    setNote({ kind: "none" });
    const result = await startBountyCheckout(problemId, cents);
    const target = result.ok ? httpsUrl(result.data.url) : null;
    if (target) {
      redirect(target);
      return;
    }
    setSending(false);
    setNote(!result.ok && result.error.kind === "unauthorized" ? { kind: "signIn" } : { kind: "failed" });
  };

  return (
    <section aria-labelledby={`bounty-${problemId}`} className="rounded-lg border border-line bg-surface p-5">
      <h2 id={`bounty-${problemId}`} className="font-display text-lg font-bold">{copy.title}</h2>
      {totalCents > 0 ? (
        <p className="mt-2">
          <span className="block text-sm text-muted-foreground">{copy.total}</span>
          <span className="font-display text-3xl font-bold tabular-nums">{money(totalCents)}</span>
        </p>
      ) : (
        <p className="mt-2 text-muted-foreground">{copy.none}</p>
      )}

      {funders.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-semibold text-muted-foreground">{copy.funders}</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {funders.map((funder) => (
              <li key={`${funder.handle}-${funder.at}`} className="flex justify-between gap-3">
                <span className="font-mono">@{funder.handle}</span>
                <span className="tabular-nums">{money(funder.amountCents)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={submit} className="mt-5 space-y-2" noValidate>
        <label htmlFor={`bounty-amount-${problemId}`} className="block text-sm font-semibold">{copy.amount}</label>
        <div className="flex gap-2">
          <input
            id={`bounty-amount-${problemId}`}
            inputMode="decimal"
            autoComplete="off"
            placeholder="25"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            aria-invalid={note.kind === "range"}
            className="h-11 min-w-0 flex-1 rounded-md border border-line bg-paper px-3 tabular-nums"
          />
          <Button type="submit" disabled={sending}>{sending ? copy.adding : copy.add}</Button>
        </div>
        {note.kind === "range" && (
          <p role="alert" className="text-sm text-refuted">
            {copy.range.replace("{min}", money(minBountyCents)).replace("{max}", money(maxBountyCents))}
          </p>
        )}
        {note.kind === "signIn" && (
          <Link to={loginHref} className="block text-sm underline underline-offset-4">{copy.signIn}</Link>
        )}
        {note.kind === "failed" && <p role="alert" className="text-sm text-refuted">{copy.failed}</p>}
        <p className="text-xs text-muted-foreground">{copy.note}</p>
        <FinalPaymentsNote copy={legal} termsHref={termsHref} className="text-xs" />
      </form>
    </section>
  );
}
