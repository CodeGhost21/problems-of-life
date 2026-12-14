import type { Locale } from "./config";

/** A message with one form per plural category. Only "other" is required; languages differ. */
export type Plural = { other: string } & Partial<Record<Intl.LDMLPluralRule, string>>;

/** Pick the right plural form for `count` in `locale` and fill in {count}. */
export function plural(locale: Locale, forms: Plural, count: number): string {
  const form = forms[new Intl.PluralRules(locale).select(count)] ?? forms.other;
  return form.replace("{count}", new Intl.NumberFormat(locale).format(count));
}
