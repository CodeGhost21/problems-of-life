import { defaultLocale, hasLocale, type Locale } from "./config";

/** The query parameter that carries the language: `/problems?lang=fr`. English has none. */
export const localeParam = "lang";

/**
 * A site path in a language. The default language gets the plain path (`/problems`); any other adds
 * `?lang=` (or `&lang=`), before any `#fragment`: `localePath("fr", "/problems#x")` is `/problems?lang=fr#x`.
 */
export function localePath(locale: string, path: string): string {
  if (locale === defaultLocale || !hasLocale(locale)) return path;
  const hash = path.indexOf("#");
  const head = hash === -1 ? path : path.slice(0, hash);
  const tail = hash === -1 ? "" : path.slice(hash);
  return `${head}${head.includes("?") ? "&" : "?"}${localeParam}=${locale}${tail}`;
}

/** The language a query string asks for, or null when it names none we speak. */
export function localeFromSearch(search: string | URLSearchParams): Locale | null {
  const value = (typeof search === "string" ? new URLSearchParams(search) : search).get(localeParam);
  return value && hasLocale(value) ? value : null;
}
