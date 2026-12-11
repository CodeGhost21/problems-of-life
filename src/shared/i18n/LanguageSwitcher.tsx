"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { locales, localeNames, type Locale } from "./config";

/** Links to the same page in every other language. */
export function LanguageSwitcher({ current, label }: { current: Locale; label: string }) {
  const pathname = usePathname();
  const rest = pathname.split("/").slice(2).join("/");

  return (
    <nav aria-label={label} className="flex flex-wrap gap-1">
      {locales.map((locale) => (
        <Link
          key={locale}
          href={`/${locale}${rest ? `/${rest}` : ""}`}
          hrefLang={locale}
          lang={locale}
          aria-current={locale === current ? "page" : undefined}
          className="rounded-full border border-line px-3 py-1.5 text-sm aria-[current=page]:border-litmus aria-[current=page]:text-litmus"
        >
          {localeNames[locale]}
        </Link>
      ))}
    </nav>
  );
}
