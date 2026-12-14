// Every problem in one table: filter bar, the range shown, one page of rows, and numbered pages.
// The rows are built into the site; votes, answers and bounties come from the API when it answers.

import { useMemo } from "react";
import { Link } from "react-router";
import { Pager } from "@/shared/design-system";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import {
  buildCatalog,
  catalogFacets,
  isCatalogNarrowed,
  pageWindow,
  parseCatalogQuery,
  selectCatalog,
  toCatalogSearch,
  type LiveStats,
  type RawQuery,
} from "../lib/catalog";
import { getProblems, getUpcomingProblems } from "../lib/get-problems";
import { CatalogFilters } from "./CatalogFilters";
import { ProblemTable } from "./ProblemTable";

export type LiveState = { kind: "loading" } | { kind: "off" } | { kind: "ready"; rows: LiveStats[] };

interface ProblemCatalogProps {
  searchParams: RawQuery;
  live: LiveState;
  dict: Pick<Dictionary, "problems">;
  locale: Locale;
}

export function ProblemCatalog({ searchParams, live, dict, locale }: ProblemCatalogProps) {
  const copy = dict.problems.catalog;
  const liveRows = live.kind === "ready" ? live.rows : null;
  const rows = useMemo(() => buildCatalog(getProblems(), getUpcomingProblems(), liveRows), [liveRows]);
  const titles = useMemo(() => new Map(rows.map((row) => [row.id, row.title])), [rows]);
  const query = parseCatalogQuery(searchParams);
  const facets = catalogFacets(rows, query);
  const page = selectCatalog(rows, query);
  const action = `/${locale}/problems`;
  const href = (n: number) => action + toCatalogSearch({ ...query, page: n });

  return (
    <div>
      <CatalogFilters query={query} facets={facets} narrowed={isCatalogNarrowed(query)} action={action} copy={copy} topics={dict.problems.topic} />

      <div className="mt-6 flex flex-wrap items-baseline justify-between gap-3 text-sm text-muted-foreground" aria-live="polite">
        <p>
          {page.total > 0 &&
            copy.range.replace("{from}", String(page.from)).replace("{to}", String(page.to)).replace("{total}", new Intl.NumberFormat(locale).format(page.total))}
        </p>
        <p>
          {live.kind === "loading" && copy.liveLoading}
          {live.kind === "off" && copy.liveOff}
        </p>
      </div>

      <div className="mt-2">
        {page.total === 0 ? (
          <p className="border-y border-line py-10 text-muted-foreground">{rows.length ? copy.noMatch : copy.empty}</p>
        ) : (
          <ProblemTable
            rows={page.rows}
            copy={copy}
            topics={dict.problems.topic}
            locale={locale}
            titleOf={(id) => titles.get(id) ?? id}
            live={live.kind === "ready"}
          />
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <Pager page={page.page} pages={page.pages} window={pageWindow(page.page, page.pages)} href={href} copy={copy.pager} />
        <Link to={`/${locale}/submit`} className="inline-flex min-h-11 items-center rounded-md border border-line bg-surface px-4 text-sm font-semibold hover:border-litmus">
          {copy.submit}
        </Link>
      </div>
    </div>
  );
}
