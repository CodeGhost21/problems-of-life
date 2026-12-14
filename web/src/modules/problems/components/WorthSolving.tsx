// The hand-written problems: one a person actually has, with the claim that would be checked shown
// under it. Ten of them, so no filter bar and no paging; the point is that each one is readable.

import { Link } from "react-router";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import type { UpcomingProblem } from "../types";

interface WorthSolvingProps {
  problems: UpcomingProblem[];
  dict: Pick<Dictionary, "problems">;
  locale: Locale;
}

export function WorthSolving({ problems, dict, locale }: WorthSolvingProps) {
  const copy = dict.problems.worth;
  return (
    <div className="@container">
      <ul className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @4xl:grid-cols-3">
        {problems.map((problem) => (
          <li key={problem.id} className="group relative flex flex-col rounded-lg border border-line bg-surface p-5 transition-colors hover:border-litmus">
            <div className="flex items-start gap-4">
              <span
                aria-hidden="true"
                className="mt-1 block h-10 w-3.5 shrink-0 rounded-sm border border-dashed border-litmus"
              />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                  <span>{dict.problems.topic[problem.topic]}</span>
                  {problem.programs?.slice(0, 3).map((name) => (
                    <code key={name} className="font-mono text-xs">
                      {name}
                    </code>
                  ))}
                </p>
                <Link
                  to={`/${locale}/problems/${problem.id}`}
                  className="mt-1 block font-display text-lg font-bold text-balance after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4"
                >
                  {problem.title}
                </Link>
                {problem.claim && (
                  <p className="mt-3 border-s-2 border-line ps-4 text-sm text-muted-foreground">
                    <span className="font-semibold text-ink">{copy.claim}: </span>
                    {problem.claim}
                  </p>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
