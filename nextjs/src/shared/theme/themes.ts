// Every theme is a [data-theme] block in src/shared/design-system/tokens.css.
// "system" sets no attribute, so the CSS follows prefers-color-scheme.
// To add one, see skills/add-a-theme/SKILL.md.
export const themes = ["system", "light", "dark", "contrast"] as const;
export type Theme = (typeof themes)[number];

export const THEME_COOKIE = "theme";

const isTheme = (value: string): value is Theme => (themes as readonly string[]).includes(value);

/** Read the saved theme from document.cookie (client only). */
export function readTheme(): Theme {
  const saved = document.cookie.match(/(?:^|; )theme=([^;]*)/)?.[1];
  return saved && isTheme(saved) ? saved : "system";
}

/** Apply a theme to <html> and remember it for a year. */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  if (theme === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", theme);
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; SameSite=Lax`;
}

// Runs in <head> before first paint, so a saved theme never flashes.
// The cookie is read here, not on the server, so every page stays statically prerendered.
export const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=([^;]*)/);var t=m&&m[1];if(t&&${JSON.stringify(
  themes,
)}.indexOf(t)>0)document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;
