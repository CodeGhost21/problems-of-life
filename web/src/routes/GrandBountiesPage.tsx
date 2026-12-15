import { Link } from "react-router";
import { GrandBounties, useGrandBountiesPage } from "@/modules/problems";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { localePath } from "@/shared/i18n";

export default function GrandBountiesPage() {
  const dict = useDictionary();
  const locale = useLocale();
  usePageMeta({ title: dict.grand.title, description: dict.grand.lede, path: localePath(locale, "/bounties"), siteName: dict.meta.title });
  const { state, pools, reload } = useGrandBountiesPage();
  return (
    <div className="pt-12">
      <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">{dict.grand.title}</h1>
      <p className="mt-4 max-w-3xl text-lg text-muted-foreground">{dict.grand.lede}</p>
      <div className="mt-10">
        <GrandBounties state={state} reload={reload} pools={pools} dict={dict} locale={locale} />
      </div>
      <p className="mt-10 text-muted-foreground">
        {dict.grand.suggest}{" "}
        <Link to={localePath(locale, "/submit")} className="font-semibold text-proved underline underline-offset-4">{dict.grand.suggestLink}</Link>
      </p>
    </div>
  );
}
