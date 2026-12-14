# Add a language

Only English ships today. Hindi, Spanish and Arabic were built and removed on 2026-12-11;
their files are in git history (commit f5eb866) if you need a starting point.

1. Add the code to `locales` and its own-language name to `localeNames` in `web/src/shared/i18n/config.ts`.
   Right-to-left? Add it to the `rtl` set there too.
2. Copy `web/src/shared/i18n/dictionaries/en.json` to `<code>.json` and translate every value. Keep the keys
   and `{placeholders}` exactly as they are. Keep `meta.title` as "Problems of Life".
3. Add one line to the `dictionaries` map in `web/src/shared/i18n/dictionaries.ts`.
4. Add cases for it to `scripts/check-i18n.ts` (the "removed locale" case there will need updating).
   Plural messages are objects (`{"one": ..., "other": ...}`); give every category the language uses.
5. Check, from `web/`: `npx tsc --noEmit` fails if a key is missing. Then `npm run build`, and open `/<code>` and
   `/<code>/design-system`. For RTL, check that `<html dir="rtl">` is set and the header mirrors.
6. Two places do not read the locale from the `:lang` route and use English directly. Each has a comment:
   `web/src/routes/ErrorPage.tsx` (add the locale to `copyFor`) and `web/vite/site-files.ts` (the default
   `<head>` meta and the share image's `alt` come from `en.json`; pick per language if the build should).
   `/` already picks the best language from `navigator.languages` (`web/src/shared/i18n/negotiate.ts`).
7. Fonts: every design's fonts in `web/src/shared/design-system/fonts.ts` (`@fontsource` packages) are Latin only. For a new script, import a
   face that covers it, or accept the system fallback and note it in `docs/brand/2026-12-11-colours.md`.
