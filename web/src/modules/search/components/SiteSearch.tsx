import { SearchIcon } from "lucide-react";
import { Link } from "react-router";
import type { SearchResponse } from "@/modules/answers";
import { fetchCatalogList, fetchCatalogSite, splitCatalog } from "@/modules/problems";
import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger, Skeleton } from "@/shared/design-system";
import { localePath, type Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { apiUrl } from "@/shared/site";
import { find, most } from "../lib/find";
import type { SearchEntry } from "../types";

interface SiteSearchProps {
  dict: Dictionary;
  locale: Locale;
}

/**
 * The search box in the header. Clicking it, or pressing Ctrl K or /, opens a search window over
 * the page: type, move with the arrow keys, Enter to go. Built like the totum site's search.
 */
export function SiteSearch({ dict, locale }: SiteSearchProps) {
  const copy = dict.search;
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<SearchEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const [indexed, setIndexed] = useState<{ query: string; results: SearchEntry[] } | null>(null);
  const term = query.trim();
  const local = entries ? find(entries, query) : [];
  const canSearch = term.length >= 2 && [...term].length <= 300;
  const remote = indexed?.query === term && term ? indexed.results : [];
  const searching = canSearch && indexed?.query !== term;
  const found = [...local.filter((entry) => entry.weight === 4), ...remote, ...local.filter((entry) => entry.weight !== 4)]
    .filter((entry, i, all) => all.findIndex((other) => other.href === entry.href) === i)
    .slice(0, most);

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
    // The index is built from the API's problems the first time the window opens, in its own chunk.
    // They are kept in memory, so the pages that list them do not ask again.
    Promise.all([import("../lib/search-index"), fetchCatalogList(), fetchCatalogSite()])
      .then(([{ searchIndex }, list, site]) => {
        if (!list.ok || !site.ok) throw new Error("the catalog could not be read");
        setEntries(searchIndex(dict, locale, { grandBounties: site.data.grandBounties, catalog: splitCatalog(list.data) }));
      })
      .catch(() => setFailed(true));
  }, [open, entries, dict, locale]);

  useEffect(() => {
    if (!open || !canSearch) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: term, limit: String(most) });
        const response = await fetch(apiUrl(`/api/search?${params}`), { signal: controller.signal });
        if (!response.ok) {
          setIndexed({ query: term, results: [] });
          return;
        }
        const { results } = await response.json() as SearchResponse;
        const rows = results.flatMap(({ title, path, startLine, href, repository }) => {
          const target = href.startsWith("https://github.com/") ? href
            : /^\/(problems|community)\/[a-z0-9-]+(?:#files)?$/.test(href) ? localePath(locale, href)
            : null;
          if (!target) return [];
          const place = path ? [repository, path.split("/").at(-1), startLine].filter(Boolean).join(" · ") : repository;
          return [{ title, place, href: target, weight: 0 }];
        });
        if (!controller.signal.aborted) setIndexed({ query: term, results: rows });
      } catch {
        // The catalog and site pages are still searchable when the index cannot be reached.
        if (!controller.signal.aborted) setIndexed({ query: term, results: [] });
      }
    }, 450);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, canSearch, term, locale]);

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
        title={`${copy.label} (${copy.shortcut})`}
        className="flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-band hover:text-ink"
      >
        <SearchIcon aria-hidden="true" className="size-4" />
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="top-[12vh] flex max-h-[75vh] w-[min(40rem,calc(100vw-2rem))] translate-y-0 flex-col gap-0 overflow-hidden p-0 sm:max-w-none"
      >
        <DialogTitle className="sr-only">{copy.label}</DialogTitle>
        <DialogDescription className="sr-only">{copy.placeholder}</DialogDescription>
        <div className="flex items-center gap-3 border-b border-line px-4 focus-within:border-litmus">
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
            className="w-full bg-transparent py-4 text-base outline-none placeholder:text-muted-foreground focus-visible:outline-none focus:outline-none"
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
              to={href}
              onClick={() => setOpen(false)}
              onPointerMove={() => setAt(i)}
              className={`block rounded-md px-3 py-2 ${i === at ? "bg-litmus-soft" : ""}`}
            >
              <span className="block leading-snug">{title}</span>
              <span className="text-sm text-muted-foreground">{place}</span>
            </Link>
          ))}
          {failed && !found.length && !searching && <p className="p-3 text-muted-foreground">{copy.unavailable}</p>}
          {!found.length && (searching || (!failed && !entries)) && (
            // Result rows in outline while the index loads: a title and its place, as each result has.
            <div aria-busy>
              <p role="status" className="sr-only">{copy.loading}</p>
              {["w-3/4", "w-1/2", "w-2/3", "w-3/5"].map((width) => (
                <div key={width} className="px-3 py-2">
                  <Skeleton className={`my-0.5 h-4 ${width}`} />
                  <Skeleton className="mt-1.5 h-3.5 w-24" />
                </div>
              ))}
            </div>
          )}
          {entries && !found.length && !searching && <p className="p-3 text-muted-foreground">{copy.empty}</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
