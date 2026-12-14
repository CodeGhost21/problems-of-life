import Link from "next/link";
import { getDictionary, getLocale, type Dictionary } from "@/shared/i18n/dictionaries";
import type { Locale } from "@/shared/i18n/config";
import { discordUrl, repoUrl, totumUrl } from "@/shared/site";

export async function SiteFooter() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return <SiteFooterView dict={dict} locale={locale} />;
}

/** The footer without reading the route; for pages outside the [lang] layout (global-not-found). */
export function SiteFooterView({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  const link = "hover:text-ink";
  return (
    <footer className="mx-auto w-full max-w-3xl px-5 pt-10 pb-12 text-sm text-muted-foreground sm:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-3 border-t border-line pt-6">
        <p>{dict.footer.note}</p>
        <nav aria-label={dict.nav.label} className="flex flex-wrap gap-x-5 gap-y-1">
          <a href={discordUrl} className={link}>{dict.nav.discord}</a>
          <a href={repoUrl} className={link}>{dict.nav.github}</a>
          <a href={totumUrl} className={link}>{dict.nav.totum}</a>
          <a href="/llms.txt" className={`font-mono text-xs ${link}`}>{dict.nav.llms}</a>
          <Link href={`/${locale}/design-system`} className={link}>{dict.nav.designSystem}</Link>
        </nav>
      </div>
    </footer>
  );
}
