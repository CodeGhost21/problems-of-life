// The TINY tiers in one place: holding at least `min` whole TINY multiplies leaderboard points by
// `boost`. The server's TINY_TIERS decides the real boost; keep these the same as production's.

export const tinyTiers: { min: number; boost: number }[] = [
  { min: 100_000, boost: 1.5 },
  { min: 1_000_000, boost: 2 },
  { min: 10_000_000, boost: 3 },
];

/** One line per tier from a template with {amount} and {boost}, numbers in the locale's format. */
export function tierLines(template: string, locale: string): string[] {
  const number = new Intl.NumberFormat(locale);
  return tinyTiers.map((t) => template.replace("{amount}", number.format(t.min)).replace("{boost}", number.format(t.boost)));
}
