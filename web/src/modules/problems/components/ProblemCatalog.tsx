// Every problem in one table: filter bar, the range shown, one page of rows, and numbered pages.
// The problems come from the API (GET /api/catalog); votes, answers and bounties come from the API when it answers.

import { useMemo } from "react";
import { Link } from "react-router";
import { fetchVoteCounts, useMyVotes, type VoteCopy } from "@/modules/votes";
import { useApiData } from "@/shared/api";
import { Pager, Skeleton } from "@/shared/design-system";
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
import type { CatalogData } from "../lib/catalog-api";
import { useCatalog } from "../lib/use-catalog";
import { CatalogFilters } from "./CatalogFilters";
import { Fetched } from "./Fetched";
import { ProblemTable } from "./ProblemTable";
import { localePath } from "@/shared/i18n";

export type LiveState = { kind: "loading" } | { kind: "off" } | { kind: "ready"; rows: LiveStats[] };

interface ProblemCatalogProps {
  searchParams: RawQuery;
  live: LiveState;
  dict: Pick<Dictionary, "problems">;
  locale: Locale;
  /** The upvote on every row. */
  votes: { copy: VoteCopy; loginHref: string };
}

export function ProblemCatalog(props: ProblemCatalogProps) {
  const [state, reload] = useCatalog();
  return (
    <Fetched state={state} reload={reload} copy={props.dict.problems.load} rows={8}>
      {(data) => <Catalog {...props} data={data} />}
    </Fetched>
  );
}

function Catalog({ searchParams, live, dict, locale, votes, data }: ProblemCatalogProps & { data: CatalogData }) {
  const copy = dict.problems.catalog;
  const liveRows = live.kind === "ready" ? live.rows : null;
  // Every problem's votes, those being stated too. Until the API has the route, the ranked counts stand.
  const [countState] = useApiData(() => fetchVoteCounts("problem"), "vote-counts");
  const counts = useMemo(() => (countState.kind === "ready" ? new Map(Object.entries(countState.data.counts)) : null), [countState]);
  const voted = useMyVotes("problem");
  // Placeholders, not numbers, until the numbers are final, so no count shows and then changes. Answers
  // and bounties wait for the ranking. A vote count waits for the counts route, or, if that has none to
  // give, for the ranking it falls back on.
  const pending = {
    numbers: live.kind === "loading",
    votes: countState.kind === "loading" || (countState.kind !== "ready" && live.kind === "loading"),
  };
  const rows = useMemo(() => buildCatalog(data.listed, data.stated, liveRows, counts), [data, liveRows, counts]);
  const titles = useMemo(() => new Map(rows.map((row) => [row.id, row.title])), [rows]);
  const query = parseCatalogQuery(searchParams);
  const facets = catalogFacets(rows, query);
  const page = selectCatalog(rows, query);
  const action = localePath(locale, "/problems");
  const href = (n: number) => action + toCatalogSearch({ ...query, page: n });

  return (
    <div>
      <CatalogFilters query={query} facets={facets} narrowed={isCatalogNarrowed(query)} action={action} copy={copy} topics={dict.problems.topic} />

      <div className="mt-6 flex flex-wrap items-baseline justify-between gap-3 text-sm text-muted-foreground" aria-live="polite">
        <p>
          {/* Community problems come with the ranking, so the total waits for it too. */}
          {live.kind === "loading" && <Skeleton inline className="h-3.5 w-28" />}
          {live.kind !== "loading" &&
            page.total > 0 &&
            copy.range.replace("{from}", String(page.from)).replace("{to}", String(page.to)).replace("{total}", new Intl.NumberFormat(locale).format(page.total))}
        </p>
        <p>
          {live.kind === "loading" && <span role="status" className="sr-only">{copy.liveLoading}</span>}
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
            // Community problems come with the ranking and can land anywhere in any sort: until it is
            // in, the page holds placeholder rows rather than rows that would then move.
            pending={{ ...pending, rows: live.kind === "loading" ? page.rows.length : 0 }}
            vote={{ ...votes, voted }}
          />
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <Pager page={page.page} pages={page.pages} window={pageWindow(page.page, page.pages)} href={href} copy={copy.pager} />
        <Link to={localePath(locale, "/submit")} className="inline-flex min-h-11 items-center rounded-md border border-line bg-surface px-4 text-sm font-semibold hover:border-litmus">
          {copy.submit}
        </Link>
      </div>
    </div>
  );
}
