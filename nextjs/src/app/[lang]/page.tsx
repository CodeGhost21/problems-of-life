import { AgentPrompt, SiteIndex, TwoWays } from "@/modules/landing";
import { getProblems } from "@/modules/problems";
import { getDictionary, getLocale } from "@/shared/i18n/dictionaries";
import { siteUrl } from "@/shared/site";

export default async function LandingPage() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const openCount = getProblems().filter((p) => p.status === "open").length;
  return (
    <>
      <section className="pt-16 sm:pt-24">
        <h1 className="font-display text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
          {dict.home.title}
        </h1>
        <p className="mt-5 text-lg text-muted-foreground">{dict.home.lede}</p>
      </section>
      <TwoWays copy={dict.home} locale={locale} />
      <AgentPrompt copy={dict.home} llmsUrl={`${siteUrl}/llms.txt`} />
      <SiteIndex dict={dict} locale={locale} openCount={openCount} />
    </>
  );
}
