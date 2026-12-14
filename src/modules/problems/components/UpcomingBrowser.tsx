// The problems being stated, as a reader meets them: a filter bar, a count, the rows, a way to see
// more, and the credit their source asks for. A Server Component; it reads the URL, so the page
// keeps it inside a <Suspense> boundary.

import Link from "next/link";
import { plural, type Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import type { RawQuery } from "../lib/filter-problems";
import {
  isUpcomingNarrowed,
  parseUpcomingQuery,
  selectUpcoming,
  toUpcomingSearch,
  upcomingFacetsFor,
  upcomingFields,
} from "../lib/filter-upcoming";
import { getUpcomingProblems, ingestedCredit } from "../lib/get-problems";
import { UpcomingFilters } from "./UpcomingFilters";
import { UpcomingList } from "./UpcomingList";

interface UpcomingBrowserProps {
  searchParams: Promise<RawQuery>;
  dict: Pick<Dictionary, "problems">;
  locale: Locale;
}

export async function UpcomingBrowser({ searchParams, dict, locale }: UpcomingBrowserProps) {
  const problems = getUpcomingProblems();
  const query = parseUpcomingQuery(await searchParams, upcomingFields(problems));
  const facets = upcomingFacetsFor(problems, query);
  const { rows, total, remaining, nextShow } = selectUpcoming(problems, query);

  const copy = dict.problems.upcoming;
  const action = `/${locale}/problems#being-stated`;
  const hasBar = problems.length > 1;

  return (
    <div>
      {hasBar && (
        <UpcomingFilters
          query={query}
          facets={facets}
          narrowed={isUpcomingNarrowed(query)}
          action={action}
          copy={copy.filters}
          topicLabels={dict.problems.topic}
        />
      )}

      {hasBar && (
        <p className="pt-4 text-sm text-muted-foreground" aria-live="polite">
          {plural(locale, copy.count, total)}
          {rows.length < total && ` · ${dict.problems.showing.replace("{shown}", String(rows.length))}`}
        </p>
      )}

      <div className="mt-6">
        {total === 0 ? (
          <p className="text-muted-foreground">{dict.problems.noMatch}</p>
        ) : (
          <UpcomingList problems={rows} dict={dict} locale={locale} />
        )}
      </div>

      {nextShow !== null && (
        <p className="mt-6">
          <Link
            href={action.replace("#being-stated", "") + toUpcomingSearch({ ...query, show: nextShow }) + "#being-stated"}
            scroll={false}
            className="inline-flex min-h-11 items-center rounded-md border border-line bg-surface px-4 text-sm font-semibold hover:border-litmus"
          >
            {plural(locale, dict.problems.more, remaining)}
          </Link>
        </p>
      )}

      {/* The licence the ingested descriptions come under. It has to stay wherever they are shown. */}
      <p className="mt-8 max-w-prose text-xs text-muted-foreground">
        {ingestedCredit.attribution} {copy.fetched.replace("{date}", ingestedCredit.fetched)}
      </p>
    </div>
  );
}
