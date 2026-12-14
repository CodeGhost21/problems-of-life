import { AccountMenu } from "@/modules/account";
import { SiteSearch } from "@/modules/search";
import { SponsorStrip, TitleSponsorLine } from "@/modules/sponsors";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";

/** The header's search and account controls, the title sponsor's line and the sponsor strip, which live in modules, for SiteFrame. */
export function headerControls(dict: Dictionary, locale: Locale) {
  return {
    search: <SiteSearch dict={dict} locale={locale} />,
    account: <AccountMenu copy={dict.account} locale={locale} />,
    sponsors: <SponsorStrip copy={dict.sponsorStrip} locale={locale} />,
    presenter: <TitleSponsorLine copy={dict.sponsorStrip} />,
  };
}
