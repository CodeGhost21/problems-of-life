import { Link, useLocation } from "react-router";
import { useMyVotes, VoteButton } from "@/modules/votes";
import { formatCents, useApiData } from "@/shared/api";
import { Badge } from "@/shared/design-system";
import { plural, type Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { fetchRanked } from "../lib/ranked-api";
import { rankSorts, type RankSort } from "../types";

interface RankedProblemsProps {
  /** From ?rank= (parseRankSort). */
  sort: RankSort;
  dict: Pick<Dictionary, "ranked" | "votes">;
  locale: Locale;
  /** The login page, coming back here. */
  loginHref: string;
}

/** The same page with ?rank= set; "hot", the default, leaves it out. Other params stay. */
function sortHref(pathname: string, search: string, sort: RankSort): string {
  const params = new URLSearchParams(search);
  if (sort === "hot") params.delete("rank");
  else params.set("rank", sort);
  const query = params.toString();
  return pathname + (query ? `?${query}` : "");
}

/**
 * Listed and community problems in one list, ranked by the server: Hot, Top, New or Bounty. Each row
 * has an upvote. Hidden when the server has ranking off; the full list below it still works.
 */
export function RankedProblems({ sort, dict, locale, loginHref }: RankedProblemsProps) {
  const copy = dict.ranked;
  const { pathname, search } = useLocation();
  const [state] = useApiData(() => fetchRanked(sort), sort);
  const voted = useMyVotes("problem");

  if (state.kind === "off") return null;

  return (
    <section id="ranked" aria-labelledby="ranked-title" className="scroll-mt-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="ranked-title" className="font-display text-xl font-bold">{copy.title}</h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">{copy.lede}</p>
        </div>
        <Link to={`/${locale}/submit`} className="inline-flex min-h-11 items-center rounded-md border border-line bg-surface px-4 text-sm font-semibold hover:border-litmus">
          {copy.submit}
        </Link>
      </div>

      <nav aria-label={copy.label} className="mt-6 flex gap-1 border-b border-line">
        {rankSorts.map((value) => (
          <Link
            key={value}
            to={sortHref(pathname, search, value)}
            preventScrollReset
            aria-current={value === sort ? "page" : undefined}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${
              value === sort ? "border-litmus text-ink" : "border-transparent text-muted-foreground hover:text-ink"
            }`}
          >
            {copy.sorts[value]}
          </Link>
        ))}
      </nav>

      <div className="mt-4" aria-live="polite">
        {state.kind === "loading" && <p role="status" className="py-4 text-muted-foreground">{copy.loading}</p>}
        {state.kind === "error" && <p className="py-4 text-muted-foreground">{copy.unavailable}</p>}
        {state.kind === "ready" && !state.data.problems.length && <p className="py-4 text-muted-foreground">{copy.empty}</p>}
        {state.kind === "ready" && state.data.problems.length > 0 && (
          <ol className="divide-y divide-line">
            {state.data.problems.map((problem) => {
              const community = problem.kind === "community";
              const isVoted = voted.has(problem.id);
              return (
                <li key={problem.id} className="flex items-start gap-4 py-4">
                  <VoteButton key={`${problem.id}:${isVoted}`} target="problem" id={problem.id} votes={problem.votes} voted={isVoted} copy={dict.votes} loginHref={loginHref} />
                  <div className="min-w-0 flex-1 pt-1">
                    <Link
                      to={community ? `/${locale}/community/${problem.id}` : `/${locale}/problems/${problem.id}`}
                      className="font-semibold text-balance hover:underline hover:underline-offset-4"
                    >
                      {problem.title}
                    </Link>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                      {community && <Badge variant="outline" className="rounded-sm">{copy.community}</Badge>}
                      <span>{plural(locale, copy.answers, problem.answers)}</span>
                      {problem.bountyCents > 0 && (
                        <span className="font-semibold text-proved">{copy.bounty.replace("{amount}", formatCents(problem.bountyCents, locale))}</span>
                      )}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}
