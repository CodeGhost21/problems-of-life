import { Link } from "react-router";
import { plural, type Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { discordUrl, newTab, repoUrl, sitePages, totumUrl } from "@/shared/site";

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
    <section aria-labelledby="index" className="mt-16 lg:mt-24">
      <h2 id="index" className="text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">{copy.title}</h2>
      <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {rows.map((row) => {
          const label = <span className="font-medium after:absolute after:inset-0">{row.label}</span>;
          return (
            <li key={row.key} className="group relative rounded-xl border border-line bg-surface p-4 transition-colors hover:border-litmus">
              {row.external ? <a {...newTab} href={row.href}>{label}</a> : <Link to={row.href}>{label}</Link>}
              <p className="mt-1 text-sm text-muted-foreground">{row.body}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
