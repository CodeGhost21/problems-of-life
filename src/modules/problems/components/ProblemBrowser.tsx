// The problem list as a reader meets it: a filter bar, a count, the rows, and a way to see more.
// A Server Component. It reads the URL, so the page keeps it inside a <Suspense> boundary and the
// rest of the page still prerenders as a static shell.

import Link from "next/link";
import { plural, type Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import {
  facetsFor,
  isNarrowed,
  parseQuery,
  selectProblems,
  toSearch,
  worthShowing,
  type RawQuery,
} from "../lib/filter-problems";
import { getProblems } from "../lib/get-problems";
import { ProblemFilters } from "./ProblemFilters";
import { ProblemList } from "./ProblemList";

interface ProblemBrowserProps {
  searchParams: Promise<RawQuery>;
  dict: Pick<Dictionary, "status" | "problems">;
  locale: Locale;
}

export async function ProblemBrowser({ searchParams, dict, locale }: ProblemBrowserProps) {
  const query = parseQuery(await searchParams);
  const problems = getProblems();
  const facets = facetsFor(problems, query);
  const { rows, total, remaining, nextShow } = selectProblems(problems, query);

  const copy = dict.problems;
  const action = `/${locale}/problems`;
  // One problem cannot be narrowed down, and a filter bar over a single row only suggests there is
  // more behind it. The bar appears by itself once a second problem is listed.
  const hasBar = problems.length > 1;

  return (
    <div>
      {hasBar && (
        <ProblemFilters
          query={query}
          facets={facets}
          show={{
            topic: worthShowing(facets.topic),
            status: worthShowing(facets.status),
            kind: worthShowing(facets.kind),
          }}
          narrowed={isNarrowed(query)}
          action={action}
          copy={copy.filters}
          labels={{ topic: copy.topic, status: dict.status, kind: copy.kind }}
        />
      )}

      {hasBar && (
        <p className="pt-4 text-sm text-muted-foreground" aria-live="polite">
          {plural(locale, copy.count, total)}
          {rows.length < total && ` · ${copy.showing.replace("{shown}", String(rows.length))}`}
        </p>
      )}

      <div className="mt-4">
        {total === 0 && isNarrowed(query) ? (
          <p className="text-muted-foreground">{copy.noMatch}</p>
        ) : (
          <ProblemList problems={rows} dict={dict} locale={locale} />
        )}
      </div>

      {nextShow !== null && (
        <p className="mt-6">
          <Link
            href={action + toSearch({ ...query, show: nextShow })}
            scroll={false}
            className="inline-flex min-h-11 items-center rounded-md border border-line bg-surface px-4 text-sm font-semibold hover:border-litmus"
          >
            {plural(locale, copy.more, remaining)}
          </Link>
        </p>
      )}
    </div>
  );
}
