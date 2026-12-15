import { OnboardingFlow } from "@/modules/onboarding";
import { Fetched, useCatalog } from "@/modules/problems";
import { useDictionary, useLocale, localePath } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";

export default function WelcomePage() {
  const dict = useDictionary();
  const locale = useLocale();
  const [catalog, reload] = useCatalog();
  usePageMeta({ title: dict.onboarding.title, description: dict.onboarding.lede, path: localePath(locale, "/welcome"), siteName: dict.meta.title, noindex: true });
  // The open problems come from the API, as on every page (modules/problems/lib/use-catalog.ts).
  return (
    <Fetched state={catalog} reload={reload} copy={dict.problems.load} rows={4} className="pt-12">
      {({ listed }) => <OnboardingFlow dict={dict} locale={locale} problems={listed.filter((p) => p.status === "open")} />}
    </Fetched>
  );
}
