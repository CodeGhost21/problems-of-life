import { Link } from "react-router";
import { useDictionary, useLocale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import type { Locale } from "@/shared/i18n/config";
import { totumUrl, repoUrl } from "@/shared/site";

export function SiteFooter() {
  const dict = useDictionary();
  const locale = useLocale();
  return <SiteFooterView dict={dict} locale={locale} />;
}

/** The footer without reading the route; for pages outside the :lang route (the unknown-URL page). */
export function SiteFooterView({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  const copy = dict.landing.footer;
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground sm:px-6">
        <p>{copy.note}</p>
        <nav className="flex flex-wrap gap-5">
          <Link to={`/${locale}/design-system`} className="underline underline-offset-4">{dict.nav.designSystem}</Link>
          <a href={totumUrl} className="underline underline-offset-4">{copy.verifier}</a>
          <a href={repoUrl} className="underline underline-offset-4">{copy.source}</a>
        </nav>
      </div>
    </footer>
  );
}
