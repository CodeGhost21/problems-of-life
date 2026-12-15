import { useEffect } from "react";
import { useNavigate } from "react-router";
import { useSession } from "@/modules/account";
import { localePath, type Locale } from "@/shared/i18n";

/**
 * Renders nothing. Sends an account the server says has not been through the first-time flow to /welcome.
 * A server that does not say (no `onboarding` in the session) sends nobody.
 */
export function OnboardingRedirect({ locale }: { locale: Locale }) {
  const session = useSession();
  const navigate = useNavigate();
  const needs = session.kind === "signed-in" && !!session.onboarding && session.onboarding.completedAt === null;
  useEffect(() => {
    if (needs) navigate(localePath(locale, "/welcome"), { replace: true });
  }, [needs, navigate, locale]);
  return null;
}
