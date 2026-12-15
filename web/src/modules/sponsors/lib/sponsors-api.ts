import { postSession, type ApiResult } from "@/shared/api";
import type { SponsorCheckout } from "../types";

// The sponsors, the title slot, the numbers and the traffic are read through GraphQL
// (lib/sponsor-queries.ts). The checkout stays on REST: it changes data and takes the cookie.

/** Starts a Stripe Checkout; the reply's url is where to send the browser. 409 title_taken when the title slot went first. */
export function startSponsorCheckout(body: SponsorCheckout): Promise<ApiResult<{ url: string }>> {
  return postSession<{ url: string }>("/api/sponsors/checkout", body);
}
