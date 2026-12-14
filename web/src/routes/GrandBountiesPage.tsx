import { Link } from "react-router";
import { GrandBounties } from "@/modules/problems";
import { usePools } from "@/modules/ranking";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";

export default function GrandBountiesPage() {
  const dict = useDictionary();
  const locale = useLocale();
  usePageMeta({ title: dict.grand.title, description: dict.grand.lede, path: `/${locale}/bounties`, siteName: dict.meta.title });
  const pools = usePools();
  return (
    <div className="pt-12">
      <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">{dict.grand.title}</h1>
      <p className="mt-4 max-w-3xl text-lg text-muted-foreground">{dict.grand.lede}</p>
      <p className="mt-4 max-w-3xl border-s-4 border-litmus ps-4 text-sm">{dict.grand.honest}</p>
      <div className="mt-10">
        <GrandBounties pools={pools} dict={dict} locale={locale} />
      </div>
      <p className="mt-10 text-muted-foreground">
        {dict.grand.suggest}{" "}
        <Link to={`/${locale}/submit`} className="font-semibold text-proved underline underline-offset-4">{dict.grand.suggestLink}</Link>
      </p>
    </div>
  );
}
