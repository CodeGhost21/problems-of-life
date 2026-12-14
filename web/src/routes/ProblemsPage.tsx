import { useSearchParams } from "react-router";
import { getHumanProblems, ProblemBrowser, UpcomingBrowser, WorthSolving } from "@/modules/problems";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";

export default function ProblemsPage() {
  const dict = useDictionary();
  const locale = useLocale();
  const [search] = useSearchParams();
  const searchParams = Object.fromEntries(search);
  usePageMeta({
    title: dict.problems.title,
    description: dict.problems.lede,
    path: `/${locale}/problems`,
    siteName: dict.meta.title,
  });
  return (
    <div className="pt-10">
      <h1 className="font-display text-5xl font-extrabold tracking-tight">{dict.problems.title}</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{dict.problems.lede}</p>
      <div className="mt-10">
        <ProblemBrowser searchParams={searchParams} dict={dict} locale={locale} />
      </div>
      <section id="worth-solving" className="mt-20 scroll-mt-20">
        <h2 className="font-display text-3xl font-extrabold">{dict.problems.worth.title}</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">{dict.problems.worth.lede}</p>
        <div className="mt-8">
          <WorthSolving problems={getHumanProblems()} dict={dict} locale={locale} />
        </div>
      </section>

      <section id="being-stated" className="mt-20 scroll-mt-20">
        <h2 className="font-display text-3xl font-extrabold">{dict.problems.upcoming.title}</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">{dict.problems.upcoming.lede}</p>
        <div className="mt-8">
          <UpcomingBrowser searchParams={searchParams} dict={dict} locale={locale} />
        </div>
      </section>
    </div>
  );
}
