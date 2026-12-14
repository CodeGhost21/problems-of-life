import type { Metadata, Viewport } from "next";
import { directionOf, locales } from "@/shared/i18n";
import { getDictionary, getLocale } from "@/shared/i18n/dictionaries";
import { themeScript } from "@/shared/theme";
import { fontVariables } from "@/shared/design-system/fonts";
import { SiteHeader } from "@/shared/layout/SiteHeader";
import { AccountMenu } from "@/modules/account";
import { SiteSearch } from "@/modules/search";
import { SiteFooter } from "@/shared/layout/SiteFooter";
import { siteUrl } from "@/shared/site";
import "../globals.css";


export function generateStaticParams(): { lang: string }[] {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const { title, description } = dict.meta;
  return {
    metadataBase: siteUrl,
    title: { default: title, template: `%s | ${title}` },
    description,
    applicationName: title,
    alternates: {
      canonical: `/${locale}`,
      languages: Object.fromEntries(locales.map((l) => [l, `/${l}`])),
    },
    // public/share.png, relative so it gets SITE_URL's path once (a file-convention image gets it twice).
    openGraph: {
      type: "website",
      siteName: title,
      title,
      description,
      locale,
      url: `/${locale}`,
      images: [{ url: "/share.png", width: 1200, height: 630, alt: dict.meta.shareAlt }],
    },
    twitter: { card: "summary_large_image", title, description, images: ["/share.png"] },
  };
}

// Browser chrome colour: --paper in tokens.css for the dark theme, the default.
export const viewport: Viewport = {
  themeColor: "#15131b",
};

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return (
    <html
      lang={locale}
      dir={directionOf(locale)}
      suppressHydrationWarning
      className={`${fontVariables} h-full antialiased`}
    >
      {/* Sets data-theme before first paint (Next's "preventing flash" guide). On a 404 React re-renders
          this layout in the browser and logs a dev-only "script tag" warning; the script already ran. */}
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        <SiteHeader
          search={<SiteSearch copy={dict.search} indexUrl={`/${locale}/search.json`} />}
          account={<AccountMenu copy={dict.account} locale={locale} />}
        />
        <main className="mx-auto w-full max-w-site flex-1 px-5 sm:px-8">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
