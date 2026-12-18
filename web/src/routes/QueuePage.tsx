import { Queue, QueueStats } from "@/modules/queue";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { localePath } from "@/shared/i18n";

export default function QueuePage() {
  const dict = useDictionary();
  const locale = useLocale();
  usePageMeta({ title: dict.queue.title, description: dict.queue.lede, path: localePath(locale, "/queue"), siteName: dict.meta.title });
  return <Queue copy={dict.queue} load={dict.problems.load} locale={locale} insights={<QueueStats copy={dict.queue} load={dict.problems.load} locale={locale} />} />;
}
