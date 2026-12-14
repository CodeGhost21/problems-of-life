"use client";

// The filter bar for the problems being stated. Like ProblemFilters, and separate on purpose: this
// list has no status and no kind, and its params carry a `u` so the two lists never read each
// other's URL. A plain GET form, so it still works with JavaScript off.

import { useRouter } from "next/navigation";
import type { ChangeEvent, FormEvent } from "react";
import { Button } from "@/shared/design-system";
import { any, pageSize } from "../lib/filter-problems";
import { toUpcomingSearch, type UpcomingFacets, type UpcomingQuery, type UpcomingSort } from "../lib/filter-upcoming";

export interface UpcomingFilterCopy {
  legend: string;
  search: string;
  searchPlaceholder: string;
  topic: string;
  field: string;
  sort: string;
  any: string;
  apply: string;
  clear: string;
  sorts: Record<UpcomingSort, string>;
}

interface UpcomingFiltersProps {
  query: UpcomingQuery;
  facets: UpcomingFacets;
  narrowed: boolean;
  /** The problems page for the current locale. The bar jumps back to this list's heading. */
  action: string;
  copy: UpcomingFilterCopy;
  topicLabels: Record<string, string>;
}

export function UpcomingFilters({ query, facets, narrowed, action, copy, topicLabels }: UpcomingFiltersProps) {
  const router = useRouter();
  const go = (patch: Partial<UpcomingQuery>) =>
    router.push(action + toUpcomingSearch({ ...query, ...patch, show: pageSize }), { scroll: false });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    go({ q: String(new FormData(event.currentTarget).get("uq") ?? "") });
  };

  return (
    <form method="get" action={action} onSubmit={onSubmit} className="border-y border-line py-4">
      <fieldset>
        <legend className="sr-only">{copy.legend}</legend>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <label className="min-w-0 flex-1 basis-64 text-sm">
            <span className="block text-muted-foreground">{copy.search}</span>
            <input
              type="search"
              name="uq"
              defaultValue={query.q}
              key={query.q}
              placeholder={copy.searchPlaceholder}
              className="mt-1 min-h-11 w-full rounded-md border border-line bg-surface px-3 text-sm placeholder:text-muted-foreground focus:border-litmus focus:outline-none"
            />
          </label>

          {facets.topic.length > 2 && (
            <Choose
              name="utopic"
              label={copy.topic}
              value={query.topic}
              choices={facets.topic}
              labels={topicLabels}
              anyLabel={copy.any}
              onChange={(event) => go({ topic: event.target.value as UpcomingQuery["topic"] })}
            />
          )}
          {facets.field.length > 2 && (
            <Choose
              name="ufield"
              label={copy.field}
              value={query.field}
              choices={facets.field}
              labels={{}}
              anyLabel={copy.any}
              onChange={(event) => go({ field: event.target.value })}
            />
          )}
          <Choose
            name="usort"
            label={copy.sort}
            value={query.sort}
            choices={(Object.keys(copy.sorts) as UpcomingSort[]).map((value) => ({ value, count: -1 }))}
            labels={copy.sorts}
            anyLabel={copy.any}
            onChange={(event) => go({ sort: event.target.value as UpcomingSort })}
          />

          <noscript>
            <Button type="submit" variant="secondary">
              {copy.apply}
            </Button>
          </noscript>

          {narrowed && (
            <a href={action} className="min-h-11 self-end py-3 text-sm text-proved underline underline-offset-4">
              {copy.clear}
            </a>
          )}
        </div>
      </fieldset>
    </form>
  );
}

interface ChooseProps {
  name: string;
  label: string;
  value: string;
  choices: { value: string; count: number }[];
  labels: Record<string, string>;
  anyLabel: string;
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
}

function Choose({ name, label, value, choices, labels, anyLabel, onChange }: ChooseProps) {
  return (
    <label className="text-sm">
      <span className="block text-muted-foreground">{label}</span>
      <select
        name={name}
        value={value}
        onChange={onChange}
        className="mt-1 min-h-11 max-w-56 rounded-md border border-line bg-surface px-2 text-sm focus:border-litmus focus:outline-none"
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
