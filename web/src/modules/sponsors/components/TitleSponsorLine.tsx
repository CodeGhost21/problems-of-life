import { httpsUrl, useApiData } from "@/shared/api";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { fetchSponsors } from "../lib/sponsors-api";
import { sponsoredTab } from "./SponsorStrip";

/**
 * "Presented by <title sponsor>": a band under the header on every page (SiteFrame's `presenter` slot).
 * Says nothing while there is no title sponsor, while it loads, or when the API fails.
 */
export function TitleSponsorLine({ copy }: { copy: Dictionary["sponsorStrip"] }) {
  const [state] = useApiData(fetchSponsors, "sponsors");
  if (state.kind !== "ready") return null;
  const title = state.data.title;
  if (!title || !httpsUrl(title.url)) return null;
  const logo = httpsUrl(title.logoUrl);

  return (
    <aside aria-label={copy.presentedBy} className="border-b border-line bg-band">
      <div className="mx-auto flex min-h-12 w-full max-w-site items-center justify-center gap-3 px-5 py-2 sm:px-8">
        <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{copy.presentedBy}</span>
        <a {...sponsoredTab} href={title.url} className="flex items-center gap-2 rounded-md font-display text-lg font-bold hover:text-litmus">
          {logo ? (
            <img src={logo} alt={title.name} referrerPolicy="no-referrer" className="h-8 w-auto max-w-48 object-contain" />
          ) : (
            <span>{title.name}</span>
          )}
        </a>
      </div>
    </aside>
  );
}
