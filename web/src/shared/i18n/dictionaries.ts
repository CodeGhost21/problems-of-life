import { type Locale } from "./config";
import en from "./dictionaries/en.json";

export type Dictionary = typeof en;

// English is the source of truth. The Dictionary type makes `tsc` fail if another file misses a key.
const dictionaries: Record<Locale, Dictionary> = { en };

/** The dictionary for a locale. */
export const loadDictionary = (locale: Locale): Dictionary => dictionaries[locale];
