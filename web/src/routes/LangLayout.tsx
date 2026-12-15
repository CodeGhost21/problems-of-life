import { useEffect } from "react";
import { Navigate, Outlet, useLocation, useSearchParams } from "react-router";
import { defaultLocale, directionOf, localeFromSearch, localeParam, LocaleProvider, negotiateLocale } from "@/shared/i18n";
import { loadDictionary } from "@/shared/i18n/dictionaries";
import { ScrollManager } from "@/shared/layout/ScrollManager";
import { SiteFrame } from "@/shared/layout/SiteFrame";
import { headerControls } from "./HeaderControls";

/**
 * Everything on the site: the language (from ?lang=, English when there is none), the page frame, and
 * the page. A browser that prefers another language we speak is sent to ?lang= once.
 */
export default function LangLayout() {
  const [params] = useSearchParams();
  const { pathname, hash } = useLocation();
  const asked = params.get(localeParam);
  const locale = localeFromSearch(params) ?? defaultLocale;

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = directionOf(locale);
  }, [locale]);

  if (asked === null) {
    const preferred = negotiateLocale(navigator.languages);
    if (preferred !== defaultLocale) {
      const next = new URLSearchParams(params);
      next.set(localeParam, preferred);
      return <Navigate to={`${pathname}?${next}${hash}`} replace />;
    }
  }
  return (
    <LocaleProvider locale={locale}>
      <ScrollManager />
      <SiteFrame {...headerControls(loadDictionary(locale), locale)}>
        <Outlet />
      </SiteFrame>
    </LocaleProvider>
  );
}
