import type { ReactNode } from "react";
import { Link } from "react-router";
import { LanguageSwitcher, useDictionary, useLocale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import type { Locale } from "@/shared/i18n/config";
import { ThemeSwitcher } from "@/shared/theme";
import { discordUrl, newTab, repoUrl, sitePages, totumUrl } from "@/shared/site";
import { SocialLinks } from "./SocialLinks";
import { localePath } from "@/shared/i18n";

/** `top` sits inside the footer, above its links: the sponsor strip, passed in by the route. */
export function SiteFooter({ top }: { top?: ReactNode }) {
  const dict = useDictionary();
  const locale = useLocale();
  return <SiteFooterView dict={dict} locale={locale} top={top} />;
}

/** The footer without reading the route; for pages outside the :lang route (the unknown-URL page). */
export function SiteFooterView({ dict, locale, top }: { dict: Dictionary; locale: Locale; top?: ReactNode }) {
  const link = "text-muted-foreground hover:text-ink";
  return (
    <footer className="mt-24 border-t border-line">
      {top}
      <div className="mx-auto grid w-full max-w-site grid-cols-2 gap-10 px-5 py-12 text-sm sm:px-8 md:grid-cols-4">
        <div className="col-span-2">
          <p className="flex items-center gap-2 font-display font-bold" lang="en">
            <img src="/icon.svg" alt="" width={24} height={24} className="brand-mark size-6" />
            {dict.meta.title}
          </p>
          <p className="mt-2 max-w-sm text-muted-foreground">{dict.footer.note}</p>
          <div className="-ms-2 mt-4 flex items-center gap-1">
            <SocialLinks labels={dict.nav.links} only={["github", "totum"]} />
            <span aria-hidden className="mx-1 h-5 w-px bg-line" />
            <LanguageSwitcher current={locale} label={dict.nav.languages} />
            <ThemeSwitcher labels={dict.theme} />
          </div>
        </div>
        <nav aria-label={dict.nav.label}>
          <ul className="space-y-2">
            {sitePages.map((page) => (
              <li key={page}><Link to={localePath(locale, `/${page}`)} className={link}>{dict.nav[page]}</Link></li>
            ))}
          </ul>
        </nav>
        <ul className="space-y-2">
          <li><a {...newTab} href={discordUrl} className={link}>{dict.nav.discord}</a></li>
          <li><a {...newTab} href={repoUrl} className={link}>{dict.nav.github}</a></li>
          <li><a {...newTab} href={totumUrl} className={link}>{dict.nav.totum}</a></li>
          <li><a href="/llms.txt" className={link}>{dict.nav.llms}</a></li>
          <li><Link to={localePath(locale, "/queue")} className={link}>{dict.nav.queue}</Link></li>
          <li><Link to={localePath(locale, "/design-system")} className={link}>{dict.nav.designSystem}</Link></li>
          <li><Link to={localePath(locale, "/terms")} className={link}>{dict.legal.links.terms}</Link></li>
          <li><Link to={localePath(locale, "/privacy")} className={link}>{dict.legal.links.privacy}</Link></li>
        </ul>
      </div>
    </footer>
  );
}
