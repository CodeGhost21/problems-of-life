import "./globals.css";
import type { Metadata } from "next";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import en from "@/shared/i18n/dictionaries/en.json";
import { themeScript } from "@/shared/theme";
import { fontVariables } from "@/shared/design-system/fonts";
import { SiteHeaderView } from "@/shared/layout/SiteHeader";
import { AccountMenu } from "@/modules/account";
import { SiteSearch } from "@/modules/search";
import { SiteFooterView } from "@/shared/layout/SiteFooter";
import { NotFoundView } from "@/shared/layout/NotFoundView";

// Unknown URLs skip the [lang] layout entirely, so this page is a whole document of its own.
// ponytail: English only; with a 2nd language, pick it from the URL's first segment here.
const dict: Dictionary = en;

export const metadata: Metadata = {
  title: `${dict.notFound.title} | ${dict.meta.title}`,
  description: dict.notFound.lede,
};

export default function GlobalNotFound() {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning className={`${fontVariables} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        <SiteHeaderView dict={dict} locale="en" search={<SiteSearch copy={dict.search} indexUrl="/en/search.json" />}
          account={<AccountMenu copy={dict.account} locale="en" />}
        />
        <main className="mx-auto w-full max-w-site flex-1 px-5 sm:px-8">
          <NotFoundView copy={dict.notFound} locale="en" />
        </main>
        <SiteFooterView dict={dict} locale="en" />
      </body>
    </html>
  );
}
