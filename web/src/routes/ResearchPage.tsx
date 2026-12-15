import { Research } from "@/modules/research";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { localePath } from "@/shared/i18n";

export default function ResearchPage() {
  const dict = useDictionary();
  const locale = useLocale();
  usePageMeta({ title: dict.research.title, description: dict.research.lede, path: localePath(locale, "/research"), siteName: dict.meta.title });
  return <Research copy={dict.research} locale={locale} />;
}
