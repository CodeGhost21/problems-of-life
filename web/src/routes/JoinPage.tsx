import { JoinGuide } from "@/modules/join";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";

export default function JoinPage() {
  const dict = useDictionary();
  const locale = useLocale();
  usePageMeta({ title: dict.join.title, description: dict.join.lede, path: `/${locale}/join`, siteName: dict.meta.title });
  return <JoinGuide dict={dict} locale={locale} />;
}
