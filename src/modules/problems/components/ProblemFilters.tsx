"use client";

// The filter bar. The only part of the problem list that needs the browser, and it needs it only to
// save a page load: it is a plain GET form, so without JavaScript the Apply button still works and
// lands on the same URL this pushes. Every string arrives as a prop.

import { useRouter } from "next/navigation";
import type { ChangeEvent, FormEvent } from "react";
import { Button } from "@/shared/design-system";
import { any, pageSize, toSearch, type Choice, type Facets, type Query, type Sort } from "../lib/filter-problems";

export interface FilterCopy {
  legend: string;
  search: string;
  searchPlaceholder: string;
  topic: string;
  status: string;
  kind: string;
  sort: string;
  any: string;
  apply: string;
  clear: string;
  sorts: Record<Sort, string>;
}

interface ProblemFiltersProps {
  query: Query;
  facets: Facets;
  /** Which filters have something to narrow. A filter with one choice is left out. */
  show: { topic: boolean; status: boolean; kind: boolean };
  narrowed: boolean;
  /** The problems page for the current locale, e.g. /en/problems. */
  action: string;
  copy: FilterCopy;
  /** Translated labels, by field value. */
  labels: { topic: Record<string, string>; status: Record<string, string>; kind: Record<string, string> };
}

export function ProblemFilters({ query, facets, show, narrowed, action, copy, labels }: ProblemFiltersProps) {
  const router = useRouter();

  // Any change starts the list again from the first page: paging is about one list, not all of them.
  const go = (patch: Partial<Query>) => router.push(action + toSearch({ ...query, ...patch, show: pageSize }));

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    go({ q: String(form.get("q") ?? "") });
  };

  const field = (name: keyof typeof labels) => (event: ChangeEvent<HTMLSelectElement>) =>
    go({ [name]: event.target.value } as Partial<Query>);

  return (
    <form method="get" action={action} onSubmit={onSubmit} className="border-y border-line py-4">
      <fieldset>
        <legend className="sr-only">{copy.legend}</legend>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <label className="min-w-0 flex-1 basis-64 text-sm">
            <span className="block text-muted-foreground">{copy.search}</span>
            <input
              type="search"
              name="q"
              defaultValue={query.q}
              placeholder={copy.searchPlaceholder}
              // defaultValue is the browser's to keep, but the URL is the truth: re-key on it so the
              // box follows Back, Forward and a cleared filter instead of holding a stale word.
              key={query.q}
              className="mt-1 min-h-11 w-full rounded-md border border-line bg-surface px-3 text-sm placeholder:text-muted-foreground focus:border-litmus focus:outline-none"
            />
          </label>

          {show.topic && (
            <Select name="topic" label={copy.topic} value={query.topic} choices={facets.topic} labels={labels.topic} anyLabel={copy.any} onChange={field("topic")} />
          )}
          {show.status && (
            <Select name="status" label={copy.status} value={query.status} choices={facets.status} labels={labels.status} anyLabel={copy.any} onChange={field("status")} />
          )}
          {show.kind && (
            <Select name="kind" label={copy.kind} value={query.kind} choices={facets.kind} labels={labels.kind} anyLabel={copy.any} onChange={field("kind")} />
          )}

          <Select
            name="sort"
            label={copy.sort}
            value={query.sort}
            choices={(Object.keys(copy.sorts) as Sort[]).map((value) => ({ value, count: -1 }))}
            labels={copy.sorts}
            anyLabel={copy.any}
            onChange={(event) => go({ sort: event.target.value as Sort })}
          />

          {/* With JavaScript the controls apply themselves; without it, this is how the form is sent. */}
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

interface SelectProps {
  name: string;
  label: string;
  value: string;
  choices: Choice<string>[];
  labels: Record<string, string>;
  anyLabel: string;
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
}

/** One filter. A count rides along with each choice, except on the sort, which hides nothing. */
function Select({ name, label, value, choices, labels, anyLabel, onChange }: SelectProps) {
  return (
    <label className="text-sm">
      <span className="block text-muted-foreground">{label}</span>
      <select
        name={name}
        value={value}
        onChange={onChange}
        className="mt-1 min-h-11 rounded-md border border-line bg-surface px-2 text-sm focus:border-litmus focus:outline-none"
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
