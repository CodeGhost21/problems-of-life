import { Link } from "react-router";
import { httpsUrl } from "@/shared/api";
import { localePath } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { useSponsorList } from "../lib/sponsor-queries";
import { sponsoredTab } from "./SponsorStrip";

/**
 * The title sponsor's line on the homepage, under the hero: the band under the header shows their
 * logo, this says in the site's own words what sponsoring pays for. Says nothing while there is no
 * title sponsor, while it loads, or when the API fails, so the homepage never holds an empty slot.
 *
 * The sentence is the site's, not the sponsor's: a sponsor record carries a name, a link and a logo
 * and nothing else, so there is no copy of theirs to show here.
 */
export function HomeTitleSponsor({ copy, locale }: { copy: Dictionary["sponsorStrip"]; locale: string }) {
  const state = useSponsorList();
  if (state.kind !== "ready") return null;
  const title = state.data.title;
  if (!title || !httpsUrl(title.url)) return null;

  const [before, after] = copy.homePitch.split("{name}");
  return (
    <p className="mt-14 text-base text-muted-foreground sm:mt-20">
      {before}
      <a {...sponsoredTab} href={title.url} className="font-semibold text-ink underline underline-offset-4 hover:text-litmus">
        {title.name}
      </a>
      {after}{" "}
      <Link to={localePath(locale, "/sponsor")} className="underline underline-offset-4 hover:text-ink">
        {copy.become}
      </Link>
    </p>
  );
}
