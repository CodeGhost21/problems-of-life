import { Link, NavLink } from "react-router";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import type { Locale } from "@/shared/i18n/config";
import { useDictionary, useLocale } from "@/shared/i18n";
import { headerPages } from "@/shared/site";
import { SocialLinks } from "./SocialLinks";

import type { ReactNode } from "react";
import { localePath } from "@/shared/i18n";
import { prefetchHome } from "@/shared/graphql";

interface Slots {
  /** The search box and the account menu, passed in by the route (shared/ never imports a module). */
  search?: ReactNode;
  account?: ReactNode;
}

export function SiteHeader({ search, account }: Slots) {
  const dict = useDictionary();
  const locale = useLocale();
  return <SiteHeaderView dict={dict} locale={locale} search={search} account={account} />;
}

/**
 * The header without reading the route; for pages outside the [lang] layout (global-not-found).
 * Desktop: one row, name, links, controls. Phone: name and controls, then the links in a row that
 * scrolls sideways.
 */
export type HeaderSlots = Slots;

export function SiteHeaderView({ dict, locale, search, account }: Slots & { dict: Dictionary; locale: Locale }) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-paper/85 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-site items-center gap-6 px-5 sm:px-8 md:gap-3 lg:gap-6">
        <Link to={localePath(locale, "/")} onMouseEnter={prefetchHome} onFocus={prefetchHome} className="flex shrink-0 items-center gap-2.5 font-display font-bold tracking-tight" lang="en">
          {/* The mark (public/icon.svg); decorative, since the name is written beside it. */}
          <img src="/icon.svg" alt="" width={28} height={28} className="brand-mark size-7" />
          {dict.meta.title}
        </Link>
        <nav aria-label={dict.nav.label} className="hidden items-center gap-1 text-sm whitespace-nowrap md:flex">
          {headerPages.map((page) => (
            <NavLink key={page} to={localePath(locale, `/${page}`)} className={({ isActive }) => `rounded-md px-2 py-2 lg:px-3 hover:bg-band hover:text-ink ${isActive ? "bg-litmus-soft font-semibold text-litmus" : "text-muted-foreground"}`}>
              {dict.nav[page]}
            </NavLink>
          ))}
        </nav>
        <div className="ms-auto flex items-center gap-1">
          {search}
          <SocialLinks labels={dict.nav.links} only={["github", "discord"]} className="hidden sm:flex" />
          {account}
        </div>
      </div>
      <nav aria-label={dict.nav.label} className="mx-auto flex w-full max-w-site gap-1 overflow-x-auto px-3 pb-2 text-sm whitespace-nowrap sm:px-6 md:hidden">
        {headerPages.map((page) => (
          <NavLink key={page} to={localePath(locale, `/${page}`)} className={({ isActive }) => `rounded-md px-2 py-1.5 hover:bg-band hover:text-ink ${isActive ? "bg-litmus-soft font-semibold text-litmus" : "text-muted-foreground"}`}>
            {dict.nav[page]}
          </NavLink>
        ))}
      </nav>
    </header>
  );
}
