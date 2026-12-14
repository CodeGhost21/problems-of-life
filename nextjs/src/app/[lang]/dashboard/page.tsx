import type { Metadata, ResolvingMetadata } from "next";
import { Dashboard } from "@/modules/dashboard";
import { getHumanProblems, getProblems, getUpcomingProblems } from "@/modules/problems";
import { getDictionary, getLocale } from "@/shared/i18n/dictionaries";
import { pageMetadata } from "@/shared/site";

export async function generateMetadata(_: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return { ...(await pageMetadata(parent, { title: dict.dashboard.title, description: dict.account.login.lede, path: `/${locale}/dashboard` })), robots: { index: false } };
}

export default async function DashboardPage() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return <Dashboard dict={dict} locale={locale} problems={getProblems()} upcoming={getUpcomingProblems()} worth={getHumanProblems()} />;
}
