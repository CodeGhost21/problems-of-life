# Add a language

1. Add the code to `locales` and its own-language name to `localeNames` in `src/shared/i18n/config.ts`.
   Right-to-left? Add it to the `rtl` set there too.
2. Copy `src/shared/i18n/dictionaries/en.json` to `<code>.json` and translate every value. Keep the keys
   and `{placeholders}` exactly as they are. Keep `meta.title` as "Problems of Life".
3. Add one line to the `dictionaries` map in `src/shared/i18n/dictionaries.ts`.
4. Check: `npx tsc --noEmit` fails if a key is missing. Then `npm run build`, and open `/<code>` and
   `/<code>/design-system`. For RTL, check that `<html dir="rtl">` is set and the header mirrors.
5. Fonts: the Google fonts in `src/app/[lang]/layout.tsx` are Latin only. For a new script, add a face
   that covers it, or accept the system fallback and note it in `brand/2026-12-11-colours.md`.
