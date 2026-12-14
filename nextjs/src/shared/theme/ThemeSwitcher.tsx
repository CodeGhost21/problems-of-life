"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { applyTheme, defaultTheme, readTheme, type Theme } from "./themes";

interface ThemeSwitcherProps {
  /** What the button does, read out and shown on hover: "Switch to light mode". */
  labels: { toLight: string; toDark: string };
}

// The cookie is the store. The server snapshot is the default (dark); React re-renders with the
// saved theme right after hydration.
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** One button: a sun in dark mode (switch to light), a moon in light mode (switch to dark). */
export function ThemeSwitcher({ labels }: ThemeSwitcherProps) {
  const theme = useSyncExternalStore(subscribe, readTheme, () => defaultTheme);
  const next: Theme = theme === "dark" ? "light" : "dark";
  const label = next === "light" ? labels.toLight : labels.toDark;
  const Icon = theme === "dark" ? Sun : Moon;

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => {
        applyTheme(next);
        listeners.forEach((listener) => listener());
      }}
      className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-band hover:text-ink"
    >
      <Icon aria-hidden="true" className="size-4" />
    </button>
  );
}
