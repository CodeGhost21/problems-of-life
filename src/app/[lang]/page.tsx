import { CheckItYourself, Credit, Hero, HowItWorks, PassMeans } from "@/modules/landing";
import { getProblems, ProblemList } from "@/modules/problems";
import { getDictionary, getLocale } from "@/shared/i18n/dictionaries";

export default async function LandingPage() {
  const [dict, locale, problems] = await Promise.all([getDictionary(), getLocale(), getProblems()]);
  const copy = dict.landing;
  return (
    <>
      <Hero copy={copy.hero} />
      <HowItWorks copy={copy.how} />
      <section id="problems" className="scroll-mt-20 border-t border-line py-16 md:py-24">
        <h2 className="font-display text-4xl font-extrabold tracking-tight">{copy.problems.title}</h2>
        <div className="mt-10">
          <ProblemList problems={problems} dict={dict} locale={locale} />
          <p className="mt-3 text-sm text-muted">{copy.problems.sample}</p>
        </div>
      </section>
      <CheckItYourself copy={copy.check} />
      <PassMeans copy={copy.pass} />
      <Credit copy={copy.credit} />
    </>
  );
}
