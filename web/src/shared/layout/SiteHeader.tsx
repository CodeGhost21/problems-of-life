import { Link } from "react-router";
import { useDictionary, useLocale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import type { Locale } from "@/shared/i18n/config";
import { LanguageSwitcher } from "@/shared/i18n";
import { ThemeSwitcher } from "@/shared/theme";

export function SiteHeader() {
  const dict = useDictionary();
  const locale = useLocale();
  return <SiteHeaderView dict={dict} locale={locale} />;
}

/** The header without reading the route; for pages outside the :lang route (the unknown-URL page). */
export function SiteHeaderView({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
        <Link to={`/${locale}`} className="font-display text-lg font-extrabold" lang="en">
          {dict.meta.title}
        </Link>
        <nav className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <Link to={`/${locale}/problems`}>{dict.nav.problems}</Link>
          <Link to={`/${locale}#how`}>{dict.nav.how}</Link>
          <Link to={`/${locale}/join`}>{dict.nav.join}</Link>
          <Link to={`/${locale}/leaderboard`}>{dict.nav.leaderboard}</Link>
        </nav>
        <div className="ms-auto flex flex-wrap items-center gap-3">
          <LanguageSwitcher current={locale} label={dict.nav.languages} />
          <ThemeSwitcher label={dict.theme.label} names={dict.theme} />
        </div>
      </div>
    </header>
  );
}
