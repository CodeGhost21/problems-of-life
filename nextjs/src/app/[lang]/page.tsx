import { AgentPrompt, SiteIndex, TwoWays } from "@/modules/landing";
import { getProblems } from "@/modules/problems";
import { getDictionary, getLocale } from "@/shared/i18n/dictionaries";
import { siteUrl } from "@/shared/site";

export default async function LandingPage() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const openCount = getProblems().filter((p) => p.status === "open").length;
  return (
    <>
      <div className="grid grid-cols-1 items-end gap-10 pt-14 sm:pt-20 lg:grid-cols-12 lg:gap-12 lg:pt-28">
        <section className="lg:col-span-7">
          <h1 className="font-display text-4xl leading-[1.02] font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl">
            {dict.home.title}
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-muted-foreground">{dict.home.lede}</p>
        </section>
        <div className="lg:col-span-5">
          <AgentPrompt copy={dict.home} llmsUrl={`${siteUrl}/llms.txt`} />
        </div>
      </div>
      <TwoWays copy={dict.home} locale={locale} />
      <SiteIndex dict={dict} locale={locale} openCount={openCount} />
    </>
  );
}
