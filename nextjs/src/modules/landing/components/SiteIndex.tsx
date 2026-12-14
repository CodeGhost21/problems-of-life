import Link from "next/link";
import { plural, type Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { discordUrl, repoUrl, sitePages, totumUrl } from "@/shared/site";

interface SiteIndexProps {
  dict: Pick<Dictionary, "home" | "nav">;
  locale: Locale;
  openCount: number;
}

/** Every place on the site and off it, one line each. */
export function SiteIndex({ dict, locale, openCount }: SiteIndexProps) {
  const copy = dict.home.index;
  const rows = [
    ...sitePages.map((page) => ({
      key: page,
      href: `/${locale}/${page}`,
      label: dict.nav[page],
      body: page === "problems" ? plural(locale, copy.problems, openCount) : copy[page],
      external: false,
    })),
    { key: "discord", href: discordUrl, label: dict.nav.discord, body: copy.discord, external: true },
    { key: "github", href: repoUrl, label: dict.nav.github, body: copy.github, external: true },
    { key: "totum", href: totumUrl, label: dict.nav.totum, body: copy.totum, external: true },
  ];
  return (
    <section aria-labelledby="index" className="mt-16">
      <h2 id="index" className="text-sm text-muted-foreground">{copy.title}</h2>
      <ul className="mt-4 divide-y divide-line border-y border-line">
        {rows.map((row) => (
          <li key={row.key} className="grid grid-cols-1 gap-x-6 py-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
            {row.external ? (
              <a href={row.href} className="font-medium underline-offset-4 hover:underline">{row.label}</a>
            ) : (
              <Link href={row.href} className="font-medium underline-offset-4 hover:underline">{row.label}</Link>
            )}
            <span className="text-muted-foreground">{row.body}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
