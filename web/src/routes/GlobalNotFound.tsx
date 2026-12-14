import { LocaleProvider, negotiateLocale, useDictionary, useLocale } from "@/shared/i18n";
import { NotFoundView } from "@/shared/layout/NotFoundView";
import { ScrollManager } from "@/shared/layout/ScrollManager";
import { SiteFrame } from "@/shared/layout/SiteFrame";
import { usePageMeta } from "@/shared/seo/usePageMeta";

// A URL that matches no route skips the :lang layout, so this page brings its own language: the
// reader's best one (navigator.languages).
export default function GlobalNotFound() {
  return (
    <LocaleProvider locale={negotiateLocale(navigator.languages)}>
      <ScrollManager />
      <SiteFrame>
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
