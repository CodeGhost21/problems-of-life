"use client";

import { useId, useSyncExternalStore } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/design-system";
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
  const id = useId();

  return (
    <div className="flex items-center gap-2 text-sm">
      <label htmlFor={id}>{label}</label>
      <Select
        value={theme}
        onValueChange={(value) => {
          applyTheme(value as Theme);
          listeners.forEach((listener) => listener());
        }}
      >
        <SelectTrigger id={id} className="data-[size=default]:h-10">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {themes.map((value) => (
            <SelectItem key={value} value={value}>
              {names[value]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
