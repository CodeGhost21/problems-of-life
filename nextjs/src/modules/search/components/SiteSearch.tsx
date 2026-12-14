"use client";

import { SearchIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { find } from "../lib/find";
import type { SearchEntry } from "../types";

interface SiteSearchProps {
  copy: Dictionary["search"];
  /** The language's index, /<lang>/search.json. Fetched the first time the box opens. */
  indexUrl: string;
}

/**
 * The search box in the header. Clicking it, or pressing Ctrl K or /, opens a search window over
 * the page: type, move with the arrow keys, Enter to go. Built like the totum site's search.
 */
export function SiteSearch({ copy, indexUrl }: SiteSearchProps) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<SearchEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const found = entries ? find(entries, query) : [];

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const typing = (event.target as HTMLElement).closest("input, textarea, select, [contenteditable]");
      if ((event.key === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !typing)) {
        event.preventDefault();
        setOpen(true);
      }
    }
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open || entries) return;
    fetch(indexUrl)
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((data: SearchEntry[]) => setEntries(data))
      .catch(() => setFailed(true));
  }, [open, entries, indexUrl]);

  function move(step: number) {
    const next = Math.max(0, Math.min(found.length - 1, at + step));
    setAt(next);
    document.getElementById(`found-${next}`)?.scrollIntoView({ block: "nearest" });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setFailed(false);
      }}
    >
      <DialogTrigger
        aria-label={copy.open}
        className="flex h-9 items-center gap-2 rounded-md text-sm text-muted-foreground hover:text-ink max-md:w-9 max-md:justify-center max-md:hover:bg-band md:w-56 md:border md:border-line md:bg-surface md:px-3 md:hover:border-litmus"
      >
        <SearchIcon aria-hidden="true" className="size-4 shrink-0" />
        <span className="max-md:sr-only">{copy.label}</span>
        <kbd className="ms-auto hidden rounded border border-line px-1.5 font-sans text-[0.7rem] md:inline">{copy.shortcut}</kbd>
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="top-[12vh] flex max-h-[75vh] w-[min(40rem,calc(100vw-2rem))] translate-y-0 flex-col gap-0 overflow-hidden p-0 sm:max-w-none"
      >
        <DialogTitle className="sr-only">{copy.label}</DialogTitle>
        <DialogDescription className="sr-only">{copy.placeholder}</DialogDescription>
        <div className="flex items-center gap-3 border-b border-line px-4">
          <SearchIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setAt(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") move(1);
              else if (event.key === "ArrowUp") move(-1);
              else if (event.key === "Enter") document.getElementById(`found-${at}`)?.click();
              else return;
              event.preventDefault();
            }}
            role="combobox"
            aria-expanded
            aria-controls="found"
            aria-activedescendant={found.length ? `found-${at}` : undefined}
            aria-label={copy.label}
            placeholder={copy.placeholder}
            className="w-full bg-transparent py-4 text-base outline-none placeholder:text-muted-foreground focus-visible:outline-none"
          />
        </div>
        <div id="found" role="listbox" aria-label={copy.label} className="overflow-auto p-2">
          {found.map(({ title, place, href }, i) => (
            <Link
              key={href}
              id={`found-${i}`}
              role="option"
              aria-selected={i === at}
              tabIndex={-1}
              href={href}
              onClick={() => setOpen(false)}
              onPointerMove={() => setAt(i)}
              className={`block rounded-md px-3 py-2 ${i === at ? "bg-litmus-soft" : ""}`}
            >
              <span className="block leading-snug">{title}</span>
              <span className="text-sm text-muted-foreground">{place}</span>
            </Link>
          ))}
          {failed && <p className="p-3 text-muted-foreground">{copy.unavailable}</p>}
          {!failed && !entries && <p className="p-3 text-muted-foreground">{copy.loading}</p>}
          {entries && !found.length && <p className="p-3 text-muted-foreground">{copy.empty}</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
