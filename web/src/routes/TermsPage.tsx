import { LegalDocument } from "@/modules/legal";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { localePath } from "@/shared/i18n";

export default function TermsPage() {
  const dict = useDictionary();
  const locale = useLocale();
  const copy = dict.legal.terms;
  usePageMeta({ title: copy.title, description: copy.lede, path: localePath(locale, "/terms"), siteName: dict.meta.title });
  return <LegalDocument copy={copy} updated={dict.legal.updated} locale={locale} />;
}
