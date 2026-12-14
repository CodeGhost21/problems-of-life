import { ArrowRight } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { getGrandBounties, viewGrandBounty } from "../lib/grand-bounties";
import { GrandBountyCard } from "./GrandBountyCard";

interface GrandBountiesProps {
  /** Money on each problem, by id, from the ranked API; undefined while it has not answered. */
  pools?: Map<string, number>;
  dict: Pick<Dictionary, "grand" | "home" | "problems">;
  locale: Locale;
  /** The home page's form: the first few, small, with a link to the rest. */
  featured?: number;
}

/** The grand bounties: every one, in full, or the first few as a teaser. */
export function GrandBounties({ pools, dict, locale, featured }: GrandBountiesProps) {
  const views = useMemo(() => getGrandBounties().map((b) => viewGrandBounty(b, pools)), [pools]);
  const statuses = dict.problems.catalog.statuses;

  if (featured) {
    return (
      <section className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-bold tracking-tight">{dict.home.grand.title}</h2>
            <p className="mt-2 max-w-2xl text-muted-foreground">{dict.home.grand.body}</p>
          </div>
          <Link to={`/${locale}/bounties`} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-proved underline-offset-4 hover:underline">
            {dict.home.grand.all}
            <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
          </Link>
        </div>
        <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {views.slice(0, featured).map((b, i) => (
            <GrandBountyCard key={b.id} bounty={b} index={i} copy={dict.grand} statuses={statuses} locale={locale} compact />
          ))}
        </ul>
        <p className="mt-4 max-w-prose text-xs text-muted-foreground">{dict.grand.honest}</p>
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
}
