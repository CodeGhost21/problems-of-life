import { getPublic, type ApiResult } from "@/shared/api";

// The TINY boost tiers come from the server (GET /api/wallets/tiers, which reads TINY_TIERS): holding
// at least `min` whole TINY multiplies leaderboard points by `boost`. The site keeps no copy.

export interface Tier {
  min: number;
  boost: number;
}

export interface Tiers {
  chain: "solana" | "evm";
  token: string | null;
  tiers: Tier[];
}

/** Public and cookie-free, so it goes to the api host. */
export const fetchTiers = (): Promise<ApiResult<Tiers>> => getPublic<Tiers>("/api/wallets/tiers");

/** One line per tier from a template with {amount} and {boost}, numbers in the locale's format. */
export function tierLines(tiers: Tier[], template: string, locale: string): string[] {
  const number = new Intl.NumberFormat(locale);
  return tiers.map((t) => template.replace("{amount}", number.format(t.min)).replace("{boost}", number.format(t.boost)));
}
