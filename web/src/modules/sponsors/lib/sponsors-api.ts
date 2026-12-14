import { getPublic, postSession, type ApiResult } from "@/shared/api";
import type { SiteStats, Sponsor, SponsorCheckout } from "../types";

/** Active sponsors, max first. Public; the server caches it for a minute. */
export function fetchSponsors(): Promise<ApiResult<{ sponsors: Sponsor[] }>> {
  return getPublic<{ sponsors: Sponsor[] }>("/api/sponsors");
}

/** The site's live numbers. Public; cached for five minutes. */
export function fetchStats(): Promise<ApiResult<SiteStats>> {
  return getPublic<SiteStats>("/api/stats");
}

/** Starts a Stripe Checkout subscription; the reply's url is where to send the browser. */
export function startSponsorCheckout(body: SponsorCheckout): Promise<ApiResult<{ url: string }>> {
  return postSession<{ url: string }>("/api/sponsors/checkout", body);
}
