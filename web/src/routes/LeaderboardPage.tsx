import { useSearchParams } from "react-router";
import { Leaderboard } from "@/modules/leaderboard";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { localePath } from "@/shared/i18n";

export default function LeaderboardPage() {
  const dict = useDictionary();
  const locale = useLocale();
  const [params] = useSearchParams();
  usePageMeta({
    title: dict.leaderboard.title,
    description: dict.leaderboard.lede,
    path: localePath(locale, "/leaderboard"),
    siteName: dict.meta.title,
  });
  return <Leaderboard copy={dict.leaderboard} items={dict.profile.items} locale={locale} sort={params.get("sort") === "firstProofs" ? "firstProofs" : "points"} />;
}
