// Two themes: dark (the default) and light. Each is a block in src/shared/design-system/tokens.css.
// With no saved choice no attribute is set, and the page is dark.
// To add one, see skills/add-a-theme/SKILL.md.
export const themes = ["light", "dark"] as const;
export type Theme = (typeof themes)[number];

export const THEME_COOKIE = "theme";

const isTheme = (value: string): value is Theme => (themes as readonly string[]).includes(value);

export const defaultTheme: Theme = "dark";

/** The theme in use (client only): the saved choice, or else dark. */
export function readTheme(): Theme {
  const saved = document.cookie.match(/(?:^|; )theme=([^;]*)/)?.[1];
  return saved && isTheme(saved) ? saved : defaultTheme;
}

/** Apply a theme to <html> and remember it for a year. */
export function applyTheme(theme: Theme): void {
  document.documentElement.setAttribute("data-theme", theme);
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; SameSite=Lax`;
}

// Runs in <head> before first paint, so a saved theme never flashes. An old saved value
// ("system", "contrast") is ignored and the page stays dark.
// The cookie is read here, not on the server, so every page stays statically prerendered.
export const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=([^;]*)/);var t=m&&m[1];if(t&&${JSON.stringify(
  themes,
)}.indexOf(t)>=0)document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;
