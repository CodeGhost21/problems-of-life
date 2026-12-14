import { defaultLocale, hasLocale, type Locale } from "./config";

/**
 * The best site language for a browser's preferred languages (`navigator.languages`, most wanted first):
 * the first one we speak, by exact tag ("en-GB" matches "en-gb") or by its main part ("en-GB" matches
 * "en"). Falls back to the default locale.
 */
export function negotiateLocale(preferred: readonly string[]): Locale {
  for (const tag of preferred) {
    const lower = tag.toLowerCase();
    if (hasLocale(lower)) return lower;
    const main = lower.split("-")[0];
    if (hasLocale(main)) return main;
  }
  return defaultLocale;
}
