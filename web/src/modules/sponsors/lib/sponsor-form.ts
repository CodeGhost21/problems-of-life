import { httpsUrl } from "@/shared/api";
import type { Plan, SponsorCheckout } from "../types";
import type { Billing } from "./billing";

export interface SponsorFields {
  name: string;
  url: string;
  logoUrl: string;
}

export type SponsorFieldErrors = Partial<Record<keyof SponsorFields, true>>;

/** The checkout body (a title is always one month), or which fields break the server's rules (name 2-80, https links). */
export function readSponsorForm(
  plan: Plan,
  { interval, payWith }: Billing,
  fields: SponsorFields,
): { ok: true; body: SponsorCheckout } | { ok: false; errors: SponsorFieldErrors } {
  const name = fields.name.trim();
  const url = fields.url.trim();
  const logoUrl = fields.logoUrl.trim();
  const errors: SponsorFieldErrors = {};
  if (name.length < 2 || name.length > 80) errors.name = true;
  if (!httpsUrl(url)) errors.url = true;
  if (logoUrl && !httpsUrl(logoUrl)) errors.logoUrl = true;
  if (Object.keys(errors).length) return { ok: false, errors };
  // The title is one month, whatever the interval toggle shows.
  const billed = plan === "title" ? "month" : interval;
  return { ok: true, body: { plan, interval: billed, payWith, name, url, ...(logoUrl ? { logoUrl } : {}) } };
}
