"use client";

import { useSyncExternalStore } from "react";
import { applyTheme, readTheme, themes, type Theme } from "./themes";

interface ThemeSwitcherProps {
  label: string;
  names: Record<Theme, string>;
}

// The cookie is the store. The server snapshot is "system"; React re-renders with the saved
// theme right after hydration, so the picker never shows the wrong value.
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// Each swatch is its design's ground with a dot of its ink (tokens.css, --swatch-*). "Match my
// device" is split, Paper on one side and Ink on the other; High contrast has a heavy ink rim.
const swatch: Record<Theme, { ground: string; ink?: string }> = {
  system: { ground: "bg-[linear-gradient(135deg,var(--swatch-light-paper)_50%,var(--swatch-dark-paper)_50%)] border-line" },
  light: { ground: "bg-(--swatch-light-paper) border-line", ink: "bg-(--swatch-light-ink)" },
  dark: { ground: "bg-(--swatch-dark-paper) border-line", ink: "bg-(--swatch-dark-ink)" },
  contrast: { ground: "bg-(--swatch-contrast-paper) border-2 border-(--swatch-contrast-ink)", ink: "bg-(--swatch-contrast-ink)" },
};

/** The colour picker: one swatch per design, with the chosen design's name beside it. */
export function ThemeSwitcher({ label, names }: ThemeSwitcherProps) {
  const theme = useSyncExternalStore(subscribe, readTheme, () => "system" as Theme);

  const choose = (value: Theme) => {
    applyTheme(value);
    listeners.forEach((listener) => listener());
  };

  return (
    <div className="flex items-center gap-2">
      <div role="radiogroup" aria-label={label} className="flex items-center gap-1.5">
        {themes.map((value, i) => {
          const checked = value === theme;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-label={names[value]}
              title={names[value]}
              tabIndex={checked ? 0 : -1}
              onClick={() => choose(value)}
              onKeyDown={(event) => {
                const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
                if (!step) return;
                event.preventDefault();
                const next = themes[(i + step + themes.length) % themes.length];
                choose(next);
                (event.currentTarget.parentElement?.children[themes.indexOf(next)] as HTMLElement | undefined)?.focus();
              }}
              className={`grid size-6 place-items-center rounded-full border ${swatch[value].ground} ${
                checked ? "ring-2 ring-ink ring-offset-2 ring-offset-paper" : ""
              }`}
            >
              {swatch[value].ink && <span aria-hidden="true" className={`size-2 rounded-full ${swatch[value].ink}`} />}
            </button>
          );
        })}
      </div>
      <span aria-hidden="true" className="hidden text-xs text-muted-foreground sm:inline">{names[theme]}</span>
    </div>
  );
}
