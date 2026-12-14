import { httpsUrl } from "@/shared/api";
import type { Interval, Plan, SponsorCheckout } from "../types";

export interface SponsorFields {
  name: string;
  url: string;
  logoUrl: string;
}

export type SponsorFieldErrors = Partial<Record<keyof SponsorFields, true>>;

/** The checkout body, or which fields break the server's rules (name 2-80, https links). */
export function readSponsorForm(
  plan: Plan,
  interval: Interval,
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
  return { ok: true, body: { plan, interval, name, url, ...(logoUrl ? { logoUrl } : {}) } };
}
