// The filter bar over the problem table: a search that narrows as you type, then one select per facet
// (each choice says how many rows it leaves) and the sort. shadcn's Input and Select (Radix). Every
// change writes the URL, so a filtered list can be shared, and starts again from page one.

import { ArrowUpDown, Search, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { Button, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/design-system";
import { any, formalized, toCatalogSearch, unproved, type CatalogFacets, type CatalogQuery, type CatalogSort } from "../lib/catalog";
import type { CatalogCopy } from "./ProblemTable";

interface CatalogFiltersProps {
  query: CatalogQuery;
  facets: CatalogFacets;
  narrowed: boolean;
  /** The problems page for the current locale, e.g. /problems. */
  action: string;
  copy: CatalogCopy;
  topics: Record<string, string>;
}

type Choice = { value: string; count: number };

/** How long typing pauses before the list follows it. */
export const SEARCH_DELAY_MS = 250;

export function CatalogFilters({ query, facets, narrowed, action, copy, topics }: CatalogFiltersProps) {
  const navigate = useNavigate();
  const go = (patch: Partial<CatalogQuery>, replace = false) =>
    navigate(action + toCatalogSearch({ ...query, ...patch, page: 1 }), { preventScrollReset: true, replace });

  // The box keeps what was typed; the URL follows it after a pause. When the URL changes some other way
  // (Clear filters, back), the box follows the URL.
  const [text, setText] = useState(query.q);
  const [seen, setSeen] = useState(query.q);
  if (seen !== query.q) {
    setSeen(query.q);
    if (text.trim() !== query.q) setText(query.q);
  }
  useEffect(() => {
    const q = text.trim();
    if (q === query.q) return;
    const id = setTimeout(() => go({ q }, true), SEARCH_DELAY_MS);
    return () => clearTimeout(id);
    // go is rebuilt each render from query; the text is what this waits on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, query.q]);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    go({ q: text.trim() });
  };
  // A filter with one value and "All" narrows nothing: it stays hidden until the data gives it work.
  const worth = (choices: Choice[]) => choices.length > 2;
  // Stage hides rows by default, so it must stay reachable even when the pool holds one stage: a search
  // that only matches unformalized rows would otherwise show nothing with no way back.
  const worthStage = (choices: Choice[]) => worth(choices) || query.stage !== formalized || choices.some((choice) => choice.value !== any && choice.value !== query.stage);
  const sorts = (Object.keys(copy.sorts) as CatalogSort[]).map((value) => ({ value, count: -1 }));

  return (
    <div role="search" aria-label={copy.legend} className="space-y-3">
      <form onSubmit={onSubmit} className="relative">
        <Search aria-hidden className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          name="q"
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-label={copy.search}
          placeholder={copy.searchPlaceholder}
          className="h-12 rounded-xl border-line bg-surface ps-12 pe-12 text-base md:text-base dark:bg-surface [&::-webkit-search-cancel-button]:hidden"
        />
        {text && (
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            aria-label={copy.clearSearch}
            onClick={() => setText("")}
            className="absolute end-1.5 top-1/2 -translate-y-1/2 rounded-lg text-muted-foreground"
          >
            <X aria-hidden />
          </Button>
        )}
      </form>

      <div className="flex flex-wrap items-center gap-2">
        {worth(facets.status) && (
          <FacetSelect label={copy.status} value={query.status} choices={facets.status} labels={copy.statuses} anyLabel={copy.any} onPick={(status) => go({ status } as Partial<CatalogQuery>)} neutral={unproved} />
        )}
        {worth(facets.topic) && (
          <FacetSelect label={copy.topic} value={query.topic} choices={facets.topic} labels={topics} anyLabel={copy.any} onPick={(topic) => go({ topic } as Partial<CatalogQuery>)} />
        )}
        {worthStage(facets.stage) && (
          <FacetSelect label={copy.stage} value={query.stage} choices={facets.stage} labels={copy.stages} anyLabel={copy.any} onPick={(stage) => go({ stage } as Partial<CatalogQuery>)} neutral={formalized} />
        )}
        {worth(facets.effort) && (
          <FacetSelect label={copy.effort} value={query.effort} choices={facets.effort} labels={copy.efforts} anyLabel={copy.any} onPick={(effort) => go({ effort } as Partial<CatalogQuery>)} />
        )}
        {worth(facets.reach) && (
          <FacetSelect label={copy.reach} value={query.reach} choices={facets.reach} labels={copy.reaches} anyLabel={copy.any} onPick={(reach) => go({ reach } as Partial<CatalogQuery>)} />
        )}
        {worth(facets.use) && (
          <FacetSelect label={copy.use} value={query.use} choices={facets.use} labels={copy.uses} anyLabel={copy.any} onPick={(use) => go({ use } as Partial<CatalogQuery>)} />
        )}
        {facets.shape[2].count > 0 && (
          <FacetSelect label={copy.shape} value={query.shape} choices={facets.shape} labels={copy.shapes} anyLabel={copy.shapes.all} onPick={(shape) => go({ shape } as Partial<CatalogQuery>)} />
        )}
        {narrowed && (
          <Button asChild variant="ghost" size="sm" className="rounded-full text-muted-foreground">
            <Link to={action} preventScrollReset>
              <X aria-hidden />
              {copy.clear}
            </Link>
          </Button>
        )}
        <div className="ms-auto">
          <FacetSelect
            label={copy.sort}
            icon={<ArrowUpDown aria-hidden className="size-3.5" />}
            value={query.sort}
            choices={sorts}
            labels={copy.sorts}
            anyLabel={copy.any}
            onPick={(sort) => go({ sort: sort as CatalogSort })}
            align="end"
          />
        </div>
      </div>
    </div>
  );
}

interface FacetSelectProps {
  label: string;
  value: string;
  choices: Choice[];
  labels: Record<string, string>;
  anyLabel: string;
  onPick: (value: string) => void;
  icon?: React.ReactNode;
  align?: "start" | "end";
  /** The choice that is the default, which is not a narrowing even though it is not "all". */
  neutral?: string;
}

/**
 * One filter as a pill: its name, then the choice. The list beside each choice says how many rows it
 * would leave; the sort hides nothing, so it has no counts. A filter that narrows the list is purple.
 */
function FacetSelect({ label, value, choices, labels, anyLabel, onPick, icon, align = "start", neutral = any }: FacetSelectProps) {
  const name = (v: string) => (v === any ? anyLabel : (labels[v] ?? v));
  const active = value !== neutral && choices.some((c) => c.count >= 0);
  return (
    <Select value={value} onValueChange={onPick}>
      <SelectTrigger
        aria-label={`${label}: ${name(value)}`}
        className={`h-10 rounded-full px-4 data-[size=default]:h-10 ${
          active ? "border-litmus/60 bg-litmus-soft text-litmus dark:bg-litmus-soft dark:hover:bg-litmus-soft" : "border-line bg-surface dark:bg-surface"
        }`}
      >
        {icon}
        <span className={active ? "" : "text-muted-foreground"}>{label}</span>
        <SelectValue>
          <span className="max-w-44 truncate font-semibold">{name(value)}</span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent position="popper" align={align} className="min-w-56">
        {choices.map((choice) => (
          <SelectItem key={choice.value} value={choice.value} className="py-2">
            <span className="flex w-full items-center justify-between gap-6">
              <span>{name(choice.value)}</span>
              {choice.count >= 0 && <span className="text-xs text-muted-foreground tabular-nums">{choice.count}</span>}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
