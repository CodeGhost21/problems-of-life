import Link from "next/link";
import { getDictionary, getLocale } from "@/shared/i18n/dictionaries";
import { LanguageSwitcher } from "@/shared/i18n";
import { ThemeSwitcher } from "@/shared/theme";

export async function SiteHeader() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
        <Link href={`/${locale}`} className="font-display text-lg font-extrabold" lang="en">
          {dict.meta.title}
        </Link>
        <nav className="flex gap-4 text-sm">
          <Link href={`/${locale}`}>{dict.nav.home}</Link>
          <Link href={`/${locale}/design-system`}>{dict.nav.designSystem}</Link>
        </nav>
        <div className="ms-auto flex flex-wrap items-center gap-3">
          <LanguageSwitcher current={locale} label={dict.nav.languages} />
          <ThemeSwitcher label={dict.theme.label} names={dict.theme} />
        </div>
      </div>
    </header>
  );
}
