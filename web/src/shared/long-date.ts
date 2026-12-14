/**
 * A day in words ("14 December 2026"), day first as the site writes dates in prose. `iso` is a date
 * ("2026-12-14") or a time; the day is read in UTC.
 */
export function longDate(iso: string, locale: string): string {
  const format = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return format.format(new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso));
}
