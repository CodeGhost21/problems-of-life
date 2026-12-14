import { createContext, useContext, type ReactNode } from "react";
import type { Locale } from "./config";
import { loadDictionary, type Dictionary } from "./dictionaries";

interface I18n {
  locale: Locale;
  dict: Dictionary;
}

const I18nContext = createContext<I18n | null>(null);

/** Gives every component below it the locale (from the :lang route param) and its dictionary. */
export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <I18nContext value={{ locale, dict: loadDictionary(locale) }}>{children}</I18nContext>;
}

function useI18n(): I18n {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useLocale and useDictionary need a LocaleProvider above them");
  return value;
}

/** The current locale, from the :lang route param. */
export const useLocale = (): Locale => useI18n().locale;

/** The dictionary for the current locale. */
export const useDictionary = (): Dictionary => useI18n().dict;
