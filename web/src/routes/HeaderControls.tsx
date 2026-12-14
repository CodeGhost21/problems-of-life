import { AccountMenu } from "@/modules/account";
import { SiteSearch } from "@/modules/search";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";

/** The header's search and account controls, which live in modules, for SiteFrame. */
export function headerControls(dict: Dictionary, locale: Locale) {
  return {
    search: <SiteSearch dict={dict} locale={locale} />,
    account: <AccountMenu copy={dict.account} locale={locale} />,
  };
}
