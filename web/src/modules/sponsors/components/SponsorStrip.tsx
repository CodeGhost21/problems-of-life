import { Link } from "react-router";
import { httpsUrl, useApiData } from "@/shared/api";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { fetchSponsors } from "../lib/sponsors-api";
import { localePath } from "@/shared/i18n";

interface SponsorStripProps {
  copy: Dictionary["sponsorStrip"];
  locale: string;
}

export const sponsoredTab = { target: "_blank", rel: "sponsored noopener noreferrer" } as const;

/**
 * The sponsors (not the title sponsor, who has TitleSponsorLine), at the top of the footer on every page (SiteFrame's `sponsors` slot). Says nothing at all
 * while there are none, while it loads, or when the API fails.
 */
export function SponsorStrip({ copy, locale }: SponsorStripProps) {
  const [state] = useApiData(fetchSponsors, "sponsors");
  if (state.kind !== "ready") return null;
  const sponsors = state.data.sponsors.filter((sponsor) => httpsUrl(sponsor.url));
  if (!sponsors.length) return null;

  return (
    <aside aria-label={copy.label} className="mx-auto w-full max-w-site px-5 pt-10 sm:px-8">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4 border-b border-line pb-8 text-sm">
        <p className="text-muted-foreground">{copy.title}</p>
        <ul className="flex flex-wrap items-center gap-x-6 gap-y-3">
          {sponsors.map((sponsor) => {
            const logo = httpsUrl(sponsor.logoUrl);
            return (
              <li key={`${sponsor.name}-${sponsor.url}`}>
                <a {...sponsoredTab} href={sponsor.url} className="flex items-center gap-2 rounded-md font-semibold hover:text-litmus">
                  {logo ? (
                    <img src={logo} alt={sponsor.name} referrerPolicy="no-referrer" loading="lazy" className="h-6 w-auto max-w-40 object-contain" />
                  ) : (
                    <span>{sponsor.name}</span>
                  )}
                </a>
              </li>
            );
          })}
        </ul>
        <Link to={localePath(locale, "/sponsor")} className="ms-auto text-muted-foreground underline underline-offset-4 hover:text-ink">{copy.become}</Link>
      </div>
    </aside>
  );
}
