# Add a theme

1. Add a `[data-theme="<name>"]` block to `web/src/shared/design-system/tokens.css` that sets **every**
   variable in the first `:root` block. A missing one silently falls back to light. Leave the last
   `:root` block (the shadcn names) alone: it follows whichever theme is active.
2. Give it its own fonts: import their `@fontsource` (or `@fontsource-variable`) packages in
   `web/src/shared/design-system/fonts.ts`, and name the families in `--type-display`,
   `--type-body` and `--type-code` in the theme's block (the browser downloads a font only when it is used). Record the choice in `docs/brand/`.
3. Add `<name>` to `themes` in `web/src/shared/theme/themes.ts` and to the list in the inline script in `web/index.html`. Keep `"system"` first.
4. Add its label under `theme` in every dictionary in `web/src/shared/i18n/dictionaries/`.
5. Check text contrast: body text 4.5:1, large text and strips 3:1, against `--paper` and `--surface`.
6. Open `/en/design-system`, pick the theme, reload: the select and the colours must both stay.
