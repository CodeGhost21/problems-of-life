import { Link } from "react-router";
import { CheckItYourself, Credit, Hero, HowItWorks, PassMeans } from "@/modules/landing";
import { getProblems, ProblemList } from "@/modules/problems";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";

export default function LandingPage() {
  const dict = useDictionary();
  const locale = useLocale();
  usePageMeta({ title: dict.meta.title, description: dict.meta.description, path: `/${locale}`, siteName: dict.meta.title });
  const problems = getProblems();
  const copy = dict.landing;
  return (
    <>
      <Hero copy={copy.hero} />
      <HowItWorks copy={copy.how} />
      <section id="problems" className="scroll-mt-20 border-t border-line py-16 md:py-24">
        <h2 className="font-display text-4xl font-extrabold tracking-tight">{copy.problems.title}</h2>
        <div className="mt-10">
          <ProblemList problems={problems} dict={dict} locale={locale} />
          <Link to={`/${locale}/problems`} className="mt-4 inline-block font-semibold text-proved underline underline-offset-4">
            {copy.problems.all}
          </Link>
        </div>
      </section>
      <CheckItYourself copy={copy.check} />
      <PassMeans copy={copy.pass} />
      <Credit copy={copy.credit} />
    </>
  );
}
