// Every language the site speaks. Add one here, add its dictionary, and the proxy,
// static params and switcher pick it up. See skills/add-a-language/SKILL.md.
export const locales = ["en", "hi", "es", "ar"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

// Shown in the language switcher, in the language itself.
export const localeNames: Record<Locale, string> = {
  en: "English",
  hi: "हिन्दी",
  es: "Español",
  ar: "العربية",
};

const rtl: ReadonlySet<Locale> = new Set(["ar"]);
export const directionOf = (locale: Locale) => (rtl.has(locale) ? "rtl" : "ltr");

export const hasLocale = (value: string): value is Locale =>
  (locales as readonly string[]).includes(value);

// Picks the best supported locale from an Accept-Language header.
// ponytail: no q-value ties or script subtags; swap for @formatjs/intl-localematcher if that matters.
export function negotiate(header: string | null): Locale {
  const wanted = (header ?? "")
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { base: tag.toLowerCase().split("-")[0], q: q ? Number(q) : 1 };
    })
    .filter((entry) => entry.base && entry.q > 0)
    .sort((a, b) => b.q - a.q);
  return wanted.map((entry) => entry.base).find(hasLocale) ?? defaultLocale;
}
