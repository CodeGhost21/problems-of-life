import { OnboardingFlow } from "@/modules/onboarding";
import { getProblems } from "@/modules/problems";
import { useDictionary, useLocale, localePath } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";

export default function WelcomePage() {
  const dict = useDictionary();
  const locale = useLocale();
  usePageMeta({ title: dict.onboarding.title, description: dict.onboarding.lede, path: localePath(locale, "/welcome"), siteName: dict.meta.title, noindex: true });
  return <OnboardingFlow dict={dict} locale={locale} problems={getProblems().filter((p) => p.status === "open")} />;
}
