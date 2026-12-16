// The problems in one table: filter bar, the range shown, one page of rows, and numbered pages. The
// server filters, sorts, counts and cuts the page (GraphQL problemTable, asked by the page's one query);
// this draws what it sent. While the next page is on its way the last one stays, marked busy.

import { useMemo } from "react";
import { Link } from "react-router";
import { useMyVotes, useVoteCounts, type VoteCopy } from "@/modules/votes";
import type { Loaded } from "@/shared/api";
import { Pager } from "@/shared/design-system";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { isCatalogNarrowed, pageWindow, toCatalogSearch, type CatalogQuery } from "../lib/catalog";
import type { TablePage } from "../lib/problems-page";
import { CatalogFilters } from "./CatalogFilters";
import { Fetched } from "./Fetched";
import { ProblemTable } from "./ProblemTable";
import { localePath } from "@/shared/i18n";

interface ProblemCatalogProps {
  query: CatalogQuery;
  table: Loaded<TablePage>;
  /** A newer page is on its way; `table` is the last one. */
  updating: boolean;
  reload: () => void;
  dict: Pick<Dictionary, "problems">;
  locale: Locale;
  /** The upvote on every row. */
  votes: { copy: VoteCopy; loginHref: string };
}

export function ProblemCatalog({ table, reload, dict, ...props }: ProblemCatalogProps) {
  return (
    <Fetched state={table} reload={reload} copy={dict.problems.load} rows={8}>
      {(data) => <Catalog {...props} dict={dict} data={data} />}
    </Fetched>
  );
}

function Catalog({ query, updating, dict, locale, votes, data }: Omit<ProblemCatalogProps, "table" | "reload"> & { data: TablePage }) {
  const copy = dict.problems.catalog;
  // The counts the vote buttons share: after this account votes they are newer than the page's rows.
  const countState = useVoteCounts("problem");
  const voted = useMyVotes("problem");
  const rows = useMemo(() => {
    if (countState.kind !== "ready") return data.rows;
    return data.rows.map((row) => ({ ...row, votes: countState.data[row.id] ?? 0 }));
  }, [data.rows, countState]);
  const action = localePath(locale, "/problems");
  const href = (n: number) => action + toCatalogSearch({ ...query, page: n });

  return (
    <div>
      <CatalogFilters query={query} facets={data.facets} narrowed={isCatalogNarrowed(query)} action={action} copy={copy} topics={dict.problems.topic} />

      <div className="mt-6 flex flex-wrap items-baseline justify-between gap-3 text-sm text-muted-foreground" aria-live="polite">
        <p>
          {data.total > 0 &&
            copy.range.replace("{from}", String(data.from)).replace("{to}", String(data.to)).replace("{total}", new Intl.NumberFormat(locale).format(data.total))}
        </p>
        <p>{updating && <span role="status" className="sr-only">{copy.liveLoading}</span>}</p>
      </div>

      <div className={`mt-2 transition-opacity ${updating ? "opacity-60" : ""}`} aria-busy={updating}>
        {data.total === 0 ? (
          <p className="border-y border-line py-10 text-muted-foreground">{isCatalogNarrowed(query) ? copy.noMatch : copy.empty}</p>
        ) : (
          <ProblemTable
            rows={rows}
            copy={copy}
            topics={dict.problems.topic}
            locale={locale}
            titleOf={(id) => data.parentTitles.get(id) ?? id}
            live
            vote={{ ...votes, voted }}
          />
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <Pager page={data.page} pages={data.pages} window={pageWindow(data.page, data.pages)} href={href} copy={copy.pager} />
        <Link to={localePath(locale, "/submit")} className="inline-flex min-h-11 items-center rounded-md border border-line bg-surface px-4 text-sm font-semibold hover:border-litmus">
          {copy.submit}
        </Link>
      </div>
    </div>
  );
}
