import { postSession, type ApiResult } from "@/shared/api";

/** Starts a Stripe Checkout for a bounty; the reply's url is where to send the browser. */
export function startBountyCheckout(problemId: string, amountCents: number): Promise<ApiResult<{ url: string }>> {
  return postSession<{ url: string }>("/api/bounties/checkout", { problemId, amountCents });
}
