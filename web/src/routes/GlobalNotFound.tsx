import { LocaleProvider, negotiateLocale, useDictionary, useLocale } from "@/shared/i18n";
import { loadDictionary } from "@/shared/i18n/dictionaries";
import { NotFoundView } from "@/shared/layout/NotFoundView";
import { ScrollManager } from "@/shared/layout/ScrollManager";
import { SiteFrame } from "@/shared/layout/SiteFrame";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { headerControls } from "./HeaderControls";

// A URL that matches no route skips the :lang layout, so this page brings its own language: the
// reader's best one (navigator.languages).
export default function GlobalNotFound() {
  const locale = negotiateLocale(navigator.languages);
  return (
    <LocaleProvider locale={locale}>
      <ScrollManager />
      <SiteFrame {...headerControls(loadDictionary(locale), locale)}>
        <NotFoundPage />
      </SiteFrame>
    </LocaleProvider>
  );
}

/** The 404 body, with its document title. Used under :lang for an id nobody has, and by GlobalNotFound. */
export function NotFoundPage() {
  const dict = useDictionary();
  const locale = useLocale();
  usePageMeta({
    title: dict.notFound.title,
    description: dict.notFound.lede,
    path: window.location.pathname,
    siteName: dict.meta.title,
  });
  return <NotFoundView copy={dict.notFound} locale={locale} />;
}
