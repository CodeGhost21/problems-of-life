import { getPublic, postSession, type ApiResult } from "@/shared/api";
import type { SiteStats, SponsorCheckout, SponsorList, TitleSlot } from "../types";

/** The title sponsor and the other active sponsors. Public; the server caches it for a minute. */
export function fetchSponsors(): Promise<ApiResult<SponsorList>> {
  return getPublic<SponsorList>("/api/sponsors");
}

/** Whether the title slot is free. Public, never cached. */
export function fetchTitleSlot(): Promise<ApiResult<TitleSlot>> {
  return getPublic<TitleSlot>("/api/sponsors/title");
}

/** The site's live numbers. Public; cached for five minutes. */
export function fetchStats(): Promise<ApiResult<SiteStats>> {
  return getPublic<SiteStats>("/api/stats");
}

/** Starts a Stripe Checkout; the reply's url is where to send the browser. 409 title_taken when the title slot went first. */
export function startSponsorCheckout(body: SponsorCheckout): Promise<ApiResult<{ url: string }>> {
  return postSession<{ url: string }>("/api/sponsors/checkout", body);
}
