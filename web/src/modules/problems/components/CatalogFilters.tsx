// The filter bar over the problem table. A plain GET form: without JavaScript the search button sends
// it and lands on the same URL this pushes. Any change starts again from page one.

import { Search } from "lucide-react";
import type { ChangeEvent, FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { any, toCatalogSearch, type CatalogFacets, type CatalogQuery, type CatalogSort } from "../lib/catalog";
import type { CatalogCopy } from "./ProblemTable";

interface CatalogFiltersProps {
  query: CatalogQuery;
  facets: CatalogFacets;
  narrowed: boolean;
  /** The problems page for the current locale, e.g. /en/problems. */
  action: string;
  copy: CatalogCopy;
  topics: Record<string, string>;
}

type Choice = { value: string; count: number };

export function CatalogFilters({ query, facets, narrowed, action, copy, topics }: CatalogFiltersProps) {
  const navigate = useNavigate();
  const go = (patch: Partial<CatalogQuery>) => navigate(action + toCatalogSearch({ ...query, ...patch, page: 1 }), { preventScrollReset: true });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    go({ q: String(new FormData(event.currentTarget).get("q") ?? "").trim() });
  };
  const pick = (name: keyof CatalogQuery) => (event: ChangeEvent<HTMLSelectElement>) => go({ [name]: event.target.value } as Partial<CatalogQuery>);
  // A filter with one value and "All" narrows nothing: it stays hidden until the data gives it work.
  const worth = (choices: Choice[]) => choices.length > 2;

  return (
    <form method="get" action={action} onSubmit={onSubmit} role="search" aria-label={copy.legend}>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
        <label className="w-full text-sm">
          <span className="sr-only">{copy.search}</span>
          <span className="flex min-h-11 items-center gap-2 rounded-md border border-line bg-surface px-3 focus-within:border-litmus">
            <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <input
              type="search"
              name="q"
              defaultValue={query.q}
              key={query.q}
              placeholder={copy.searchPlaceholder}
              className="min-w-0 flex-1 bg-transparent py-2 outline-none placeholder:text-muted-foreground"
            />
          </span>
        </label>
        {worth(facets.status) && (
          <Select name="status" label={copy.status} value={query.status} choices={facets.status} labels={copy.statuses} anyLabel={copy.any} onChange={pick("status")} />
        )}
        {worth(facets.topic) && <Select name="topic" label={copy.topic} value={query.topic} choices={facets.topic} labels={topics} anyLabel={copy.any} onChange={pick("topic")} />}
        {worth(facets.source) && (
          <Select name="source" label={copy.source} value={query.source} choices={facets.source} labels={copy.sources} anyLabel={copy.any} onChange={pick("source")} />
        )}
        {facets.shape[2].count > 0 && (
          <Select name="shape" label={copy.shape} value={query.shape} choices={facets.shape} labels={copy.shapes} anyLabel={copy.shapes.all} onChange={pick("shape")} />
        )}
        <Select
          name="sort"
          label={copy.sort}
          value={query.sort}
          choices={(Object.keys(copy.sorts) as CatalogSort[]).map((value) => ({ value, count: -1 }))}
          labels={copy.sorts}
          anyLabel={copy.any}
          onChange={pick("sort")}
        />
        <noscript>
          <button type="submit" className="min-h-11 rounded-md border border-line px-4 text-sm font-semibold">{copy.apply}</button>
        </noscript>
        {narrowed && (
          <Link to={action} className="min-h-11 py-3 text-sm text-proved underline underline-offset-4">
            {copy.clear}
          </Link>
        )}
      </div>
    </form>
  );
}

interface SelectProps {
  name: string;
  label: string;
  value: string;
  choices: Choice[];
  labels: Record<string, string>;
  anyLabel: string;
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
}

/** One filter, with how many rows each choice would leave. The sort hides nothing, so it has no counts. */
function Select({ name, label, value, choices, labels, anyLabel, onChange }: SelectProps) {
  return (
    <label className="text-sm max-sm:w-[calc(50%-0.5rem)]">
      <span className="block text-muted-foreground">{label}</span>
      <select
        name={name}
        value={value}
        onChange={onChange}
        className="mt-1 min-h-11 w-full rounded-md sm:w-auto sm:max-w-56 border border-line bg-surface px-2 text-sm focus:border-litmus focus:outline-none"
      >
        {choices.map((choice) => {
          const text = choice.value === any ? anyLabel : (labels[choice.value] ?? choice.value);
          return (
            <option key={choice.value} value={choice.value}>
              {choice.count < 0 ? text : `${text} (${choice.count})`}
            </option>
          );
        })}
      </select>
    </label>
  );
}
