# Add a theme

The site has two themes: dark (the default, the first `:root` block) and light (`[data-theme="light"]`).
The header's sun button switches between them. A third theme needs a picker again, so ask first.

1. Add a `[data-theme="<name>"]` block to `nextjs/src/shared/design-system/tokens.css` that sets **every**
   colour and `--glow-*` variable in the first `:root` block. A missing one silently falls back to dark.
   Leave the last `:root` block (the shadcn names) alone: it follows whichever theme is active.
2. Keep the one font family (`fonts.ts`). Record any change in `docs/brand/`.
3. Add `<name>` to `themes` in `nextjs/src/shared/theme/themes.ts`, and give `ThemeSwitcher` a way to
   reach it.
4. Add its labels under `theme` in every dictionary in `nextjs/src/shared/i18n/dictionaries/`.
5. Check text contrast: body text 4.5:1, large text and strips 3:1, against `--paper` and `--surface`.
6. Open `/en/design-system`, pick the theme, reload: the choice and the colours must both stay.
