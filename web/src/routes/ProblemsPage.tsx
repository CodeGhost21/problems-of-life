import { useLocation, useSearchParams } from "react-router";
import { loginPath } from "@/modules/account";
import { getHumanProblems, ProblemBrowser, UpcomingBrowser, WorthSolving } from "@/modules/problems";
import { parseRankSort, RankedProblems } from "@/modules/ranking";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";

export default function ProblemsPage() {
  const dict = useDictionary();
  const locale = useLocale();
  const [search] = useSearchParams();
  const { pathname } = useLocation();
  const searchParams = Object.fromEntries(search);
  usePageMeta({
    title: dict.problems.title,
    description: dict.problems.lede,
    path: `/${locale}/problems`,
    siteName: dict.meta.title,
  });
  return (
    <div className="pt-12">
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{dict.problems.title}</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{dict.problems.lede}</p>
      <div className="mt-10">
        <RankedProblems sort={parseRankSort(search.get("rank"))} dict={dict} locale={locale} loginHref={loginPath(locale, pathname)} />
      </div>
      <div className="mt-14">
        <ProblemBrowser searchParams={searchParams} dict={dict} locale={locale} />
      </div>
      <section id="worth-solving" className="mt-20 scroll-mt-20">
        <h2 className="font-display text-xl font-bold">{dict.problems.worth.title}</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">{dict.problems.worth.lede}</p>
        <div className="mt-8">
          <WorthSolving problems={getHumanProblems()} dict={dict} locale={locale} />
        </div>
      </section>

      <section id="being-stated" className="mt-20 scroll-mt-20">
        <h2 className="font-display text-xl font-bold">{dict.problems.upcoming.title}</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">{dict.problems.upcoming.lede}</p>
        <div className="mt-8">
          <UpcomingBrowser searchParams={searchParams} dict={dict} locale={locale} />
        </div>
      </section>
    </div>
  );
}
