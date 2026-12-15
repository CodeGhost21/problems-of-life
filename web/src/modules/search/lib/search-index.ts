import { getGrandBounties, getHumanProblems, getProblems, getUpcomingProblems } from "@/modules/problems";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { sitePages } from "@/shared/site";
import type { SearchEntry } from "../types";
import { localePath } from "@/shared/i18n";

/** Everything search can find, in one language: the pages, then every problem once. */
export function searchIndex(dict: Dictionary, locale: Locale): SearchEntry[] {
  const places = dict.search.places;
  const topic = (t: keyof Dictionary["problems"]["topic"]) => dict.problems.topic[t];
  const pages: SearchEntry[] = [
    { title: dict.nav.home, place: places.page, href: localePath(locale, "/"), weight: 4 },
    ...sitePages.map((page) => ({ title: dict.nav[page], place: places.page, href: localePath(locale, `/${page}`), weight: 4 })),
  ];
  const grand = getGrandBounties().map((b) => ({
    title: b.title,
    place: `${places.grand} · ${topic(b.topic)}`,
    href: localePath(locale, `/bounties#${b.id}`),
    weight: 3,
  }));
  const seen = new Set<string>();
  const once = (entry: SearchEntry) => !seen.has(entry.href) && seen.add(entry.href) !== undefined;
  const problems = getProblems().map((p) => ({
    title: p.title,
    place: `${places.problem} · ${topic(p.topic)} · ${dict.status[p.status]}`,
    href: localePath(locale, `/problems/${p.id}`),
    weight: 3,
  }));
  const worth = getHumanProblems().map((p) => ({
    title: p.title,
    place: `${places.worth} · ${topic(p.topic)}`,
    href: localePath(locale, `/problems/${p.id}`),
    weight: 2,
  }));
  const stated = getUpcomingProblems().map((p) => ({
    title: p.title,
    place: `${places.stated} · ${p.field ?? topic(p.topic)}`,
    href: localePath(locale, `/problems/${p.id}`),
    weight: 1,
  }));
  return [...pages, ...grand, ...[...problems, ...worth, ...stated].filter(once)];
}
