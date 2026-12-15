import { LoginPanel } from "@/modules/account";
import { SignInTerms } from "@/modules/legal";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { localePath } from "@/shared/i18n";

export default function LoginPage() {
  const dict = useDictionary();
  const locale = useLocale();
  const copy = dict.account.login;
  usePageMeta({ title: copy.title, description: copy.lede, path: localePath(locale, "/login"), siteName: dict.meta.title, noindex: true });
  return (
    <div className="mx-auto max-w-md py-20 sm:py-28">
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{copy.title}</h1>
      <p className="mt-4 text-lg text-muted-foreground">{copy.lede}</p>
      <div className="mt-10 rounded-lg border border-line bg-surface p-6 sm:p-8">
        <LoginPanel copy={copy} locale={locale} />
      </div>
      <div className="mt-6">
        <SignInTerms copy={dict.legal} locale={locale} />
      </div>
      <p className="mt-8 text-sm text-muted-foreground">{copy.agents}</p>
    </div>
  );
}
