import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { FinalPaymentsNote } from "@/modules/legal";
import { formatCents, httpsUrl } from "@/shared/api";
import { Badge, Button } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { chooseInterval, choosePayWith, initialBilling, monthlyAllowed } from "../lib/billing";
import { planPrice } from "../lib/pricing";
import { readSponsorForm, type SponsorFieldErrors, type SponsorFields } from "../lib/sponsor-form";
import { startSponsorCheckout } from "../lib/sponsors-api";
import { intervals, payWiths, plans, type Plan } from "../types";

interface SponsorPlansProps {
  copy: Dictionary["sponsor"];
  /** "All payments are final and non-refundable. See the Terms." */
  legal: Dictionary["legal"];
  locale: string;
  /** The login page, coming back here. */
  loginHref: string;
  /** The Terms of Service page. */
  termsHref: string;
  /** Sends the browser to Stripe Checkout. */
  redirect?: (url: string) => void;
}

type Note = "none" | "signIn" | "failed" | "off";

const goTo = (url: string) => window.location.assign(url);
const input = "h-11 w-full rounded-md border border-line bg-paper px-3 aria-invalid:border-refuted";

/**
 * How to pay (card, monthly or yearly; stablecoin, yearly only), the two plans with their price, and
 * the form that opens Stripe Checkout. Starts on card, billed monthly.
 */
export function SponsorPlans({ copy, legal, locale, loginHref, termsHref, redirect = goTo }: SponsorPlansProps) {
  const [billing, setBilling] = useState(initialBilling);
  const { interval, payWith } = billing;
  const [plan, setPlan] = useState<Plan>("pro");
  const [fields, setFields] = useState<SponsorFields>({ name: "", url: "", logoUrl: "" });
  const [errors, setErrors] = useState<SponsorFieldErrors>({});
  const [note, setNote] = useState<Note>("none");
  const [sending, setSending] = useState(false);
  const money = (cents: number) => formatCents(cents, locale);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const form = readSponsorForm(plan, billing, fields);
    if (!form.ok) {
      setErrors(form.errors);
      return;
    }
    setErrors({});
    setNote("none");
    setSending(true);
    const result = await startSponsorCheckout(form.body);
    const target = result.ok ? httpsUrl(result.data.url) : null;
    if (target) {
      redirect(target);
      return;
    }
    setSending(false);
    if (result.ok) setNote("failed");
    else setNote(result.error.kind === "unauthorized" ? "signIn" : result.error.kind === "not_configured" ? "off" : "failed");
  };

  const text = (key: keyof SponsorFields, hint: string, error: string, required: boolean) => (
    <div>
      <label htmlFor={`sponsor-${key}`} className="block text-sm font-semibold">{copy.form[key]}</label>
      <input
        id={`sponsor-${key}`}
        name={key}
        type={key === "name" ? "text" : "url"}
        required={required}
        value={fields[key]}
        onChange={(event) => setFields((f) => ({ ...f, [key]: event.target.value }))}
        aria-invalid={errors[key] ? true : undefined}
        aria-describedby={`sponsor-${key}-hint`}
        className={`${input} mt-1`}
      />
      <p id={`sponsor-${key}-hint`} className={`mt-1 text-sm ${errors[key] ? "text-refuted" : "text-muted-foreground"}`}>
        {errors[key] ? error : hint}
      </p>
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{copy.payWith.label}</legend>
          <div className="inline-flex rounded-lg border border-line bg-surface p-1">
            {payWiths.map((value) => (
              <label
                key={value}
                className={`inline-flex min-h-10 cursor-pointer items-center rounded-md px-4 text-sm font-semibold has-focus-visible:outline-2 has-focus-visible:outline-(--focus) ${
                  payWith === value ? "bg-litmus-soft text-litmus" : "text-muted-foreground hover:text-ink"
                }`}
              >
                <input type="radio" name="payWith" value={value} checked={payWith === value} onChange={() => setBilling((b) => choosePayWith(b, value))} className="sr-only" />
                {copy.payWith[value]}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <p id="sponsor-billing" className="mb-2 text-sm font-semibold">{copy.billing}</p>
          <div role="group" aria-labelledby="sponsor-billing" className="inline-flex rounded-lg border border-line bg-surface p-1">
            {intervals.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={interval === value}
                disabled={value === "month" && !monthlyAllowed(payWith)}
                onClick={() => setBilling((b) => chooseInterval(b, value))}
                className={`inline-flex min-h-10 items-center gap-2 rounded-md px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
                  interval === value ? "bg-litmus-soft text-litmus" : "text-muted-foreground hover:text-ink"
                }`}
              >
                {value === "month" ? copy.monthly : copy.annual}
                {value === "year" && <Badge variant="outline" className="rounded-sm border-proved/40 text-proved">{copy.free}</Badge>}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="-mt-4 space-y-1 text-sm text-muted-foreground" aria-live="polite">
        {payWith === "stablecoin" && <p>{copy.payWith.stablecoinNote}</p>}
        <p>{copy.cardFailing}</p>
      </div>

      <fieldset>
        <legend className="sr-only">{copy.form.plan}</legend>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {plans.map((value) => {
            const price = planPrice(value, interval);
            const chosen = plan === value;
            return (
              <label
                key={value}
                data-plan={value}
                className={`relative flex cursor-pointer flex-col rounded-lg border bg-surface p-6 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--focus) ${
                  chosen ? "border-litmus" : "border-line hover:border-litmus"
                }`}
              >
                <input type="radio" name="plan" value={value} checked={chosen} onChange={() => setPlan(value)} className="sr-only" />
                <span className="flex items-center justify-between gap-3">
                  <span className="font-display text-xl font-bold">{copy.plans[value].name}</span>
                  {chosen && <Badge variant="outline" className="rounded-sm border-litmus/40 text-litmus">{copy.chosen}</Badge>}
                </span>
                <span className="mt-4 flex items-baseline gap-1">
                  <span className="font-display text-4xl font-bold tabular-nums">{money(price.chargeCents)}</span>
                  <span className="text-muted-foreground">{interval === "month" ? copy.perMonth : copy.perYear}</span>
                </span>
                {interval === "year" && (
                  <span className="mt-1 text-sm text-proved">{copy.monthlyEquivalent.replace("{amount}", money(price.perMonthCents))}</span>
                )}
                <span className="mt-4 text-muted-foreground">{copy.plans[value].body}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="max-w-xl space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold">{copy.form.title}</h2>
          <p className="mt-1 text-muted-foreground">{copy.form.lede}</p>
        </div>
        {text("name", copy.form.nameHint, copy.errors.name, true)}
        {text("url", copy.form.urlHint, copy.errors.url, true)}
        {text("logoUrl", copy.form.logoUrlHint, copy.errors.logoUrl, false)}
        <Button type="submit" disabled={sending}>{sending ? copy.form.sending : copy.form.submit}</Button>
        {note === "signIn" && <Link to={loginHref} className="block underline underline-offset-4">{copy.errors.signIn}</Link>}
        {note === "failed" && <p role="alert" className="text-refuted">{copy.errors.failed}</p>}
        {note === "off" && <p role="alert" className="text-muted-foreground">{copy.errors.off}</p>}
        <p className="text-sm text-muted-foreground">{copy.form.note}</p>
        <FinalPaymentsNote copy={legal} termsHref={termsHref} />
      </div>
    </form>
  );
}
