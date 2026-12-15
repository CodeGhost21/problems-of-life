import { loginPath } from "@/modules/account";
import { SiteNumbers, SponsorPlans, TrafficTrend } from "@/modules/sponsors";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { localePath } from "@/shared/i18n";

export default function SponsorPage() {
  const dict = useDictionary();
  const locale = useLocale();
  const copy = dict.sponsor;
  const path = localePath(locale, "/sponsor");
  usePageMeta({ title: copy.title, description: copy.lede, path, siteName: dict.meta.title });
  return (
    <div className="pt-12">
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{copy.title}</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{copy.lede}</p>

      <div className="mt-12">
        <TrafficTrend copy={copy.traffic} locale={locale} />
      </div>

      <section aria-labelledby="numbers-title" className="mt-12">
        <h2 id="numbers-title" className="font-display text-xl font-bold">{copy.numbers.title}</h2>
        <p className="mt-2 text-muted-foreground">{copy.numbers.lede}</p>
        <div className="mt-6">
          <SiteNumbers copy={copy.numbers} locale={locale} />
        </div>
      </section>

      <div className="mt-14">
        <SponsorPlans copy={copy} legal={dict.legal} locale={locale} loginHref={loginPath(locale, path)} termsHref={localePath(locale, "/terms")} />
      </div>
    </div>
  );
}
