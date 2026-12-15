import { loginPath, SignedInOnly } from "@/modules/account";
import { WalletPanel } from "@/modules/wallet";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { localePath } from "@/shared/i18n";

export default function WalletPage() {
  const dict = useDictionary();
  const locale = useLocale();
  const copy = dict.wallet;
  const path = localePath(locale, "/wallet");
  usePageMeta({ title: copy.title, description: copy.lede, path, siteName: dict.meta.title, noindex: true });
  return (
    <SignedInOnly locale={locale} checking={copy.checking}>
      <div className="pt-12">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{copy.title}</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{copy.lede}</p>
        <div className="mt-10">
          <WalletPanel copy={copy} locale={locale} loginHref={loginPath(locale, path)} />
        </div>
      </div>
    </SignedInOnly>
  );
}
