"use client";

import { useSyncExternalStore } from "react";
import { applyTheme, readTheme, themes, type Theme } from "./themes";

interface ThemeSwitcherProps {
  label: string;
  names: Record<Theme, string>;
}

// The cookie is the store. The server snapshot is "system"; React re-renders with the saved
// theme right after hydration, so the select never shows the wrong value.
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function ThemeSwitcher({ label, names }: ThemeSwitcherProps) {
  const theme = useSyncExternalStore(subscribe, readTheme, () => "system" as Theme);

  return (
    <label className="flex items-center gap-2 text-sm">
      <span>{label}</span>
      <select
        value={theme}
        onChange={(event) => {
          applyTheme(event.target.value as Theme);
          listeners.forEach((listener) => listener());
        }}
        className="min-h-10 rounded-md border border-line bg-surface px-2 text-ink"
      >
        {themes.map((value) => (
          <option key={value} value={value}>
            {names[value]}
          </option>
        ))}
      </select>
    </label>
  );
}
