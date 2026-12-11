# Add a theme

1. Add a `[data-theme="<name>"]` block to `src/shared/design-system/tokens.css` that sets **every**
   variable in `:root`. A missing one silently falls back to light.
2. Add `<name>` to `themes` in `src/shared/theme/themes.ts`. Keep `"system"` first.
3. Add its label under `theme` in every dictionary in `src/shared/i18n/dictionaries/`.
4. Check text contrast: body text 4.5:1, large text and strips 3:1, against `--paper` and `--surface`.
5. Open `/en/design-system`, pick the theme, reload: the select and the colours must both stay.
