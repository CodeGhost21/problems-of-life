import { getPublic, postSession, type ApiResult } from "@/shared/api";
import type { BountyPool } from "../types";

/** The funded pool on one problem, repo or community. Public. */
export function fetchBounty(problemId: string): Promise<ApiResult<BountyPool>> {
  return getPublic<BountyPool>(`/api/bounties?problemId=${encodeURIComponent(problemId)}`);
}

/** Starts a Stripe Checkout for a bounty; the reply's url is where to send the browser. */
export function startBountyCheckout(problemId: string, amountCents: number): Promise<ApiResult<{ url: string }>> {
  return postSession<{ url: string }>("/api/bounties/checkout", { problemId, amountCents });
}
