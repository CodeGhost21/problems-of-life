import { AgentPrompt, HomeLeaders, HomeNumbers, HomeProblems, SiteIndex, TwoWays, Typewriter } from "@/modules/landing";
import { getProblems, GrandBounties } from "@/modules/problems";
import { usePools } from "@/modules/ranking";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { siteUrl } from "@/shared/site";

export default function LandingPage() {
  const dict = useDictionary();
  const locale = useLocale();
  usePageMeta({ title: dict.meta.title, description: dict.home.lede, path: `/${locale}`, siteName: dict.meta.title, imageAlt: dict.meta.shareTitle });
  const openCount = getProblems().filter((p) => p.status === "open").length;
  const pools = usePools();
  return (
    <>
      <div className="grid grid-cols-1 items-end gap-10 pt-14 sm:pt-20 lg:grid-cols-12 lg:gap-12 lg:pt-28">
        <section className="lg:col-span-7">
          <h1 className="font-display text-5xl leading-[1.02] font-bold tracking-tight text-balance sm:text-6xl lg:text-7xl">
            {dict.home.title}
          </h1>
          <Typewriter
            phrases={dict.home.typewriter}
            label={dict.home.typewriterLabel}
            className="mt-3 font-display text-3xl leading-tight font-bold tracking-tight text-litmus sm:text-4xl lg:text-5xl"
          />
          <p className="mt-8 max-w-2xl text-xl font-semibold text-balance">{dict.home.pitch}</p>
          <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{dict.home.lede}</p>
        </section>
        <div className="lg:col-span-5">
          <AgentPrompt copy={dict.home} llmsUrl={`${siteUrl}/llms.txt`} />
        </div>
      </div>
      <GrandBounties pools={pools} dict={dict} locale={locale} featured={4} />
      <HomeNumbers copy={dict.home.live} locale={locale} />
      <HomeProblems copy={dict.home.live} locale={locale} />
      <HomeLeaders copy={dict.home.live} locale={locale} />
      <TwoWays copy={dict.home} locale={locale} />
      <SiteIndex dict={dict} locale={locale} openCount={openCount} />
    </>
  );
}
