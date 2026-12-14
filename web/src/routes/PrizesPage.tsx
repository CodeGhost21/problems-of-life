import { Prizes } from "@/modules/prizes";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";

export default function PrizesPage() {
  const dict = useDictionary();
  const locale = useLocale();
  usePageMeta({ title: dict.prizes.title, description: dict.prizes.lede, path: `/${locale}/prizes`, siteName: dict.meta.title });
  return <Prizes copy={dict.prizes} locale={locale} />;
}
