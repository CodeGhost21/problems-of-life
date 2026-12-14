import { useEffect } from "react";
import { Outlet, useParams } from "react-router";
import { directionOf, hasLocale, LocaleProvider } from "@/shared/i18n";
import { loadDictionary } from "@/shared/i18n/dictionaries";
import { ScrollManager } from "@/shared/layout/ScrollManager";
import { SiteFrame } from "@/shared/layout/SiteFrame";
import GlobalNotFound from "./GlobalNotFound";
import { headerControls } from "./HeaderControls";

/** Everything under /:lang: the language, the page frame, and the page. An unknown language is a 404. */
export default function LangLayout() {
  const { lang = "" } = useParams<{ lang: string }>();
  const locale = hasLocale(lang) ? lang : null;

  useEffect(() => {
    if (!locale) return;
    document.documentElement.lang = locale;
    document.documentElement.dir = directionOf(locale);
  }, [locale]);

  if (!locale) return <GlobalNotFound />;
  return (
    <LocaleProvider locale={locale}>
      <ScrollManager />
      <SiteFrame {...headerControls(loadDictionary(locale), locale)}>
        <Outlet />
      </SiteFrame>
    </LocaleProvider>
  );
}
