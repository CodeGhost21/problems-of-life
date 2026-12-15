import type { Loaded } from "@/shared/api";
import { fieldState, useQuery, WalletTiersDocument, type WalletTiersQuery } from "@/shared/graphql";

// The TINY boost tiers come from the server (GraphQL walletTiers, GET /api/wallets/tiers, which reads
// TINY_TIERS): holding at least `min` whole TINY multiplies leaderboard points by `boost`. The site
// keeps no copy.

export interface Tier {
  min: number;
  boost: number;
}

export interface Tiers {
  chain: "solana" | "evm";
  token: string | null;
  tiers: Tier[];
}

/** GraphQL's tiers as the module's: a list that came back null is empty. */
export function tiersFromGraph(tiers: NonNullable<WalletTiersQuery["walletTiers"]>): Tiers {
  return { chain: tiers.chain as Tiers["chain"], token: tiers.token, tiers: tiers.tiers ?? [] };
}

/** The tiers, through GraphQL: every part of a page that shows them shares one request. */
export function useTiers(): Loaded<Tiers> {
  const state = fieldState(useQuery(WalletTiersDocument, {}), (d) => d.walletTiers, "walletTiers");
  return state.kind === "ready" ? { kind: "ready", data: tiersFromGraph(state.data) } : state;
}

/** One line per tier from a template with {amount} and {boost}, numbers in the locale's format. */
export function tierLines(tiers: Tier[], template: string, locale: string): string[] {
  const number = new Intl.NumberFormat(locale);
  return tiers.map((t) => template.replace("{amount}", number.format(t.min)).replace("{boost}", number.format(t.boost)));
}
