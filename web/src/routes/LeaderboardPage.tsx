import { Leaderboard } from "@/modules/leaderboard";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";

export default function LeaderboardPage() {
  const dict = useDictionary();
  const locale = useLocale();
  usePageMeta({
    title: dict.leaderboard.title,
    description: dict.leaderboard.lede,
    path: `/${locale}/leaderboard`,
    siteName: dict.meta.title,
  });
  return <Leaderboard copy={dict.leaderboard} />;
}
