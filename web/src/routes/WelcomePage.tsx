import { OnboardingFlow } from "@/modules/onboarding";
import { useCatalog } from "@/modules/problems";
import { useDictionary, useLocale, localePath } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";

export default function WelcomePage() {
  const dict = useDictionary();
  const locale = useLocale();
  usePageMeta({ title: dict.onboarding.title, description: dict.onboarding.lede, path: localePath(locale, "/welcome"), siteName: dict.meta.title, noindex: true });
  // The open problems come from the API (modules/problems/lib/use-catalog.ts). Only the last step needs
  // them, so the flow itself does not wait for them.
  const [catalog, reload] = useCatalog();
  return <OnboardingFlow dict={dict} locale={locale} catalog={catalog} reload={reload} />;
}
