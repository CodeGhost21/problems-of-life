import { setSessionOnboarding, type Onboarding } from "@/modules/account";
import { postSession } from "@/shared/api";

/**
 * Tell the server this person finished or skipped the first-time flow (POST /api/onboarding/complete), and
 * let every part of the page know. If the server cannot be reached the page still moves on, with the flow
 * marked done for this visit, so a failed request never traps anyone in a loop of redirects.
 */
export async function completeOnboarding(now: () => Date = () => new Date()): Promise<boolean> {
  const result = await postSession<Onboarding>("/api/onboarding/complete", {});
  if (result.ok) {
    setSessionOnboarding(result.data);
    return true;
  }
  setSessionOnboarding({ completedAt: now().toISOString(), agentLinkedAt: null });
  return false;
}
