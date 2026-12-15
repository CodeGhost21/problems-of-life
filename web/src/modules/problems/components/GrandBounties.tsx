import type { Loaded } from "@/shared/api";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import type { CatalogData } from "../lib/catalog-api";
import { viewGrandBounty } from "../lib/grand-bounties";
import type { GrandBounty } from "../types";
import { Fetched } from "./Fetched";
import { GrandBountyCard } from "./GrandBountyCard";

/** What the grand bounties need: the bounties themselves, and the catalog their pieces are looked up in. */
export interface GrandBountiesData {
  grandBounties: GrandBounty[];
  catalog: Pick<CatalogData, "listed" | "stated">;
}

interface GrandBountiesProps {
  /** From the page's query (the home page's, or the bounties page's). */
  state: Loaded<GrandBountiesData>;
  reload: () => void;
  /** Money on each problem, by id, from the ranking by bounty; undefined while it has not answered. */
  pools?: Map<string, number>;
  dict: Pick<Dictionary, "grand" | "home" | "problems">;
  locale: Locale;
  /** The home page's form: the first few, small; each links to its place on the bounties page. */
  featured?: number;
}

/** The grand bounties: every one, in full, or the first few as a teaser. */
export function GrandBounties({ state, reload, pools, dict, locale, featured }: GrandBountiesProps) {
  const statuses = dict.problems.catalog.statuses;

  return (
    <Fetched state={state} reload={reload} copy={dict.problems.load} rows={featured ? 2 : 4}>
      {({ grandBounties, catalog: { listed, stated } }) => {
        const views = grandBounties.map((b) => viewGrandBounty(b, pools, listed, stated));
        if (featured) {
          return (
            <section aria-label={dict.home.grand.title} className="mt-16">
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {views.slice(0, featured).map((b, i) => (
                  <GrandBountyCard key={b.id} bounty={b} index={i} copy={dict.grand} statuses={statuses} locale={locale} compact />
                ))}
              </ul>
            </section>
          );
        }
        return (
          <div className="space-y-6">
            {views.map((b, i) => (
              <GrandBountyCard key={b.id} bounty={b} index={i} copy={dict.grand} statuses={statuses} locale={locale} />
            ))}
          </div>
        );
      }}
    </Fetched>
  );
}
