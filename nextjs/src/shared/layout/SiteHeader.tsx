import Link from "next/link";
import { getDictionary, getLocale, type Dictionary } from "@/shared/i18n/dictionaries";
import type { Locale } from "@/shared/i18n/config";
import { LanguageSwitcher } from "@/shared/i18n";
import { ThemeSwitcher } from "@/shared/theme";
import { sitePages } from "@/shared/site";

export async function SiteHeader() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return <SiteHeaderView dict={dict} locale={locale} />;
}

/** The header without reading the route; for pages outside the [lang] layout (global-not-found). */
export function SiteHeaderView({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  return (
    <header className="mx-auto w-full max-w-3xl px-5 pt-6 sm:px-6 sm:pt-8">
      <div className="flex items-center justify-between gap-4">
        <Link href={`/${locale}`} className="font-display text-base font-semibold tracking-tight" lang="en">
          {dict.meta.title}
        </Link>
        <div className="flex items-center gap-3">
          <LanguageSwitcher current={locale} label={dict.nav.languages} />
          <ThemeSwitcher label={dict.theme.label} names={dict.theme} />
        </div>
      </div>
      <nav aria-label={dict.nav.label} className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
        {sitePages.map((page) => (
          <Link key={page} href={`/${locale}/${page}`} className="hover:text-ink">
            {dict.nav[page]}
          </Link>
        ))}
      </nav>
    </header>
  );
}
