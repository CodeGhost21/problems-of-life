import { LegalDocument } from "@/modules/legal";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { localePath } from "@/shared/i18n";

export default function PrivacyPage() {
  const dict = useDictionary();
  const locale = useLocale();
  const copy = dict.legal.privacy;
  usePageMeta({ title: copy.title, description: copy.lede, path: localePath(locale, "/privacy"), siteName: dict.meta.title });
  return <LegalDocument copy={copy} updated={dict.legal.updated} locale={locale} />;
}
