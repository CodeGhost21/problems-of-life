import { useEffect } from "react";
import { useNavigate } from "react-router";
import { useSession } from "@/modules/account";
import { localePath, type Locale } from "@/shared/i18n";
import { useOnboardingStore } from "../lib/onboarding-store";

/** Renders nothing. Sends an account that has not been through the first-time flow in this browser to /welcome. */
export function OnboardingRedirect({ locale }: { locale: Locale }) {
  const session = useSession();
  const seen = useOnboardingStore((state) => state.seen);
  const navigate = useNavigate();
  const id = session.kind === "signed-in" ? session.user.id : null;
  const needs = id !== null && !seen.includes(id);
  useEffect(() => {
    if (needs) navigate(localePath(locale, "/welcome"), { replace: true });
  }, [needs, navigate, locale]);
  return null;
}
