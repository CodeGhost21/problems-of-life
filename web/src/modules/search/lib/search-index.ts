import type { CatalogData, GrandBounty } from "@/modules/problems";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { sitePages } from "@/shared/site";
import type { SearchEntry } from "../types";
import { localePath } from "@/shared/i18n";

/** What search reads from the API: the grand bounties (GET /api/catalog/site) and every problem (GET /api/catalog). */
export interface SearchData {
  grandBounties: GrandBounty[];
  catalog: CatalogData;
}

/** Everything search can find, in one language: the pages, then every problem once. */
export function searchIndex(dict: Dictionary, locale: Locale, { grandBounties, catalog }: SearchData): SearchEntry[] {
  const places = dict.search.places;
  const topic = (t: keyof Dictionary["problems"]["topic"]) => dict.problems.topic[t];
  const pages: SearchEntry[] = [
    { title: dict.nav.home, place: places.page, href: localePath(locale, "/"), weight: 4 },
    ...sitePages.map((page) => ({ title: dict.nav[page], place: places.page, href: localePath(locale, `/${page}`), weight: 4 })),
  ];
  const grand = grandBounties.map((b) => ({
    title: b.title,
    place: `${places.grand} · ${topic(b.topic)}`,
    href: localePath(locale, `/bounties#${b.id}`),
    weight: 3,
  }));
  const seen = new Set<string>();
  const once = (entry: SearchEntry) => !seen.has(entry.href) && seen.add(entry.href) !== undefined;
  const problems = catalog.listed.map((p) => ({
    title: p.title,
    place: `${places.problem} · ${topic(p.topic)} · ${dict.status[p.status]}`,
    href: localePath(locale, `/problems/${p.id}`),
    weight: 3,
  }));
  const worth = catalog.worth.map((p) => ({
    title: p.title,
    place: `${places.worth} · ${topic(p.topic)}`,
    href: localePath(locale, `/problems/${p.id}`),
    weight: 2,
  }));
  const stated = catalog.stated.map((p) => ({
    title: p.title,
    place: `${places.stated} · ${p.field ?? topic(p.topic)}`,
    href: localePath(locale, `/problems/${p.id}`),
    weight: 1,
  }));
  return [...pages, ...grand, ...[...problems, ...worth, ...stated].filter(once)];
}
