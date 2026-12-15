// Every language the site speaks. English only for now; the routing, proxy, switcher and
// right-to-left support are all in place. To add one, see skills/maintainers/add-a-language/SKILL.md.
export const locales = ["en"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

// Shown in the language switcher, in the language itself.
export const localeNames: Record<Locale, string> = {
  en: "English",
};

// Right-to-left locales go here, e.g. "ar". Sets <html dir="rtl">.
const rtl: ReadonlySet<Locale> = new Set([]);
export const directionOf = (locale: Locale) => (rtl.has(locale) ? "rtl" : "ltr");

export const hasLocale = (value: string): value is Locale =>
  (locales as readonly string[]).includes(value);
