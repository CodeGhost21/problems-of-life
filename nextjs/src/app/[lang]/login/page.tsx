import type { Metadata, ResolvingMetadata } from "next";
import { Suspense } from "react";
import { LoginPanel } from "@/modules/account";
import { getDictionary, getLocale } from "@/shared/i18n/dictionaries";
import { pageMetadata } from "@/shared/site";

export async function generateMetadata(_: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return { ...(await pageMetadata(parent, { title: dict.account.login.title, description: dict.account.login.lede, path: `/${locale}/login` })), robots: { index: false } };
}

export default async function LoginPage() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const copy = dict.account.login;
  return (
    <div className="mx-auto max-w-md py-20 sm:py-28">
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{copy.title}</h1>
      <p className="mt-4 text-lg text-muted-foreground">{copy.lede}</p>
      <div className="mt-10 rounded-lg border border-line bg-surface p-6 sm:p-8">
        <Suspense>
          <LoginPanel copy={copy} locale={locale} />
        </Suspense>
      </div>
      <p className="mt-8 text-sm text-muted-foreground">{copy.agents}</p>
    </div>
  );
}
