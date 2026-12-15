import { Dashboard } from "@/modules/dashboard";
import { getHumanProblems, getProblems, getUpcomingProblems } from "@/modules/problems";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { localePath } from "@/shared/i18n";

export default function DashboardPage() {
  const dict = useDictionary();
  const locale = useLocale();
  usePageMeta({ title: dict.dashboard.title, description: dict.account.login.lede, path: localePath(locale, "/dashboard"), siteName: dict.meta.title, noindex: true });
  return <Dashboard dict={dict} locale={locale} problems={getProblems()} upcoming={getUpcomingProblems()} worth={getHumanProblems()} />;
}
