import { useState } from "react";
import { useSearchParams } from "react-router";
import { httpsUrl, useApiData, type ApiError, type ApiResult } from "@/shared/api";
import { Alert, AlertDescription, Button } from "@/shared/design-system";
import { plural, type Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { payoutCountries } from "../lib/countries";
import { fetchPayoutAccount, openPayoutDashboard, startPayoutSetup } from "../lib/payouts-api";
import { PayoutsList } from "./PayoutsList";

interface PayoutsSectionProps {
  copy: Dictionary["payouts"];
  locale: Locale;
  /** Sends the browser to Stripe's onboarding. */
  redirect?: (url: string) => void;
  /** Opens a blank tab, or null when the browser blocks it. Called in the click, before any request. */
  openWindow?: () => Window | null;
  className?: string;
}

type Busy = "none" | "setup" | "dashboard";
type Note = "none" | keyof Dictionary["payouts"]["errors"];

const goTo = (url: string) => window.location.assign(url);
const blankTab = () => window.open("", "_blank");
const field = "mt-1 h-10 w-full rounded-md border border-line bg-paper px-3";

const errorNote = (error: ApiError): Note => (error.kind === "http" && error.code === "country_locked" ? "countryLocked" : "failed");

/**
 * The solver's payout account at Stripe: set it up (pick a country, then Stripe's own form), finish it
 * while Stripe still needs details, or open the Stripe dashboard once payouts are on. Hidden when
 * payouts are off on the server.
 */
export function PayoutsSection({ copy, locale, redirect = goTo, openWindow = blankTab, className }: PayoutsSectionProps) {
  const [account] = useApiData(fetchPayoutAccount, "payout-account");
  const [params] = useSearchParams();
  const [country, setCountry] = useState("US");
  const [busy, setBusy] = useState<Busy>("none");
  const [note, setNote] = useState<Note>("none");

  if (account.kind === "off" || account.kind === "loading") return null;
  const banner = params.get("payouts");

  /** Asks the server for a Stripe link and hands it to `go`; with none, calls `fail` and says why. */
  const follow = async (kind: Busy, request: () => Promise<ApiResult<{ url: string }>>, go: (url: string) => void, fail = () => {}) => {
    setBusy(kind);
    setNote("none");
    const result = await request();
    const url = result.ok ? httpsUrl(result.data.url) : null;
    if (url && kind === "setup") return go(url); // the page is leaving: stay busy
    setBusy("none");
    if (url) return go(url);
    fail();
    setNote(result.ok ? "failed" : errorNote(result.error));
  };

  // The tab opens in the click itself, before the request: a popup blocker allows that. It is pointed
  // at Stripe once the link arrives, closed if none does. Blocked anyway: Stripe opens in this tab.
  const openDashboard = () => {
    const tab = openWindow();
    const go = (url: string) => {
      if (!tab) return redirect(url);
      tab.opener = null;
      tab.location.href = url;
    };
    void follow("dashboard", openPayoutDashboard, go, () => tab?.close());
  };

  const working = busy !== "none";
  const setUpButton = (label: string, chosen: string) => (
    <Button type="button" onClick={() => follow("setup", () => startPayoutSetup(chosen), redirect)} disabled={working}>
      {busy === "setup" ? copy.opening : label}
    </Button>
  );

  const body = () => {
    if (account.kind === "error") return <p className="mt-3 text-sm text-muted-foreground">{copy.errors.unavailable}</p>;
    const { status, country: stored, requirementsDue = 0 } = account.data;
    if (status === "enabled")
      return (
        <>
          <p className="mt-3 text-sm">{copy.enabled}</p>
          <div className="mt-4">
            <Button type="button" variant="outline" onClick={openDashboard} disabled={working}>
              {busy === "dashboard" ? copy.opening : copy.dashboard}
            </Button>
          </div>
        </>
      );
    if (status === "pending")
      return (
        <>
          <p className="mt-3 text-sm">{copy.pending}</p>
          {requirementsDue > 0 && <p className="mt-1 text-sm text-muted-foreground">{plural(locale, copy.requirements, requirementsDue)}</p>}
          <div className="mt-4">{setUpButton(copy.finish, stored ?? country)}</div>
        </>
      );
    return (
      <>
        <label className="mt-4 block text-sm">
          <span className="block text-muted-foreground">{copy.country}</span>
          <select name="country" value={country} onChange={(event) => setCountry(event.target.value)} className={field}>
            {payoutCountries(locale).map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
          <span className="mt-1 block text-xs text-muted-foreground">{copy.countryNote}</span>
        </label>
        <div className="mt-4">{setUpButton(copy.setUp, country)}</div>
      </>
    );
  };

  return (
    <section aria-labelledby="payouts-title" className={className}>
      <h2 id="payouts-title" className="font-display text-lg font-bold">{copy.title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{copy.note}</p>
      {(banner === "done" || banner === "refresh") && (
        <Alert role="status" className="mt-4 rounded-none border-0 border-s-4 border-litmus bg-litmus-soft p-3">
          <AlertDescription className="text-ink">{copy.banners[banner]}</AlertDescription>
        </Alert>
      )}
      {body()}
      <p aria-live="polite" className="mt-3 text-sm text-refuted">{note !== "none" && copy.errors[note]}</p>
      <PayoutsList copy={copy.list} locale={locale} />
    </section>
  );
}
