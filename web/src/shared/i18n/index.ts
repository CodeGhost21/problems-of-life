export * from "./config";
export { LanguageSwitcher } from "./LanguageSwitcher";
export { LocaleProvider, useDictionary, useLocale } from "./LocaleProvider";
export { negotiateLocale } from "./negotiate";
export { plural, type Plural } from "./plural";
// Dictionary and loadDictionary come from "@/shared/i18n/dictionaries".
export { localeFromSearch, localeParam, localePath } from "./paths";
