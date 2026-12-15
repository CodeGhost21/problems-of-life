import { useMemo } from "react";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { viewGrandBounty } from "../lib/grand-bounties";
import { combineLoaded, useCatalog, useCatalogSite } from "../lib/use-catalog";
import { Fetched } from "./Fetched";
import { GrandBountyCard } from "./GrandBountyCard";

interface GrandBountiesProps {
  /** Money on each problem, by id, from the ranked API; undefined while it has not answered. */
  pools?: Map<string, number>;
  dict: Pick<Dictionary, "grand" | "home" | "problems">;
  locale: Locale;
  /** The home page's form: the first few, small; each links to its place on the bounties page. */
  featured?: number;
}

/** The grand bounties: every one, in full, or the first few as a teaser. */
export function GrandBounties({ pools, dict, locale, featured }: GrandBountiesProps) {
  const [site, reloadSite] = useCatalogSite();
  const [catalog, reloadCatalog] = useCatalog();
  const state = useMemo(() => combineLoaded(site, catalog), [site, catalog]);
  const statuses = dict.problems.catalog.statuses;

  return (
    <Fetched state={state} reload={() => (reloadSite(), reloadCatalog())} copy={dict.problems.load} rows={featured ? 2 : 4}>
      {([{ grandBounties }, { listed, stated }]) => {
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
