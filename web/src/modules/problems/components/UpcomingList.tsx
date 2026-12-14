import { Link } from "react-router";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import type { UpcomingProblem } from "../types";

interface UpcomingListProps {
  problems: UpcomingProblem[];
  dict: Pick<Dictionary, "problems">;
  locale: Locale;
}

/** Problems still being stated: a blank, dashed strip, because there is nothing to dip yet. */
export function UpcomingList({ problems, dict, locale }: UpcomingListProps) {
  const copy = dict.problems.upcoming;
  return (
    <div className="@container">
      <ul className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @4xl:grid-cols-3">
        {problems.map((problem) => (
          <li key={problem.id} className="group relative flex flex-col rounded-lg border border-line bg-surface p-5 transition-colors hover:border-litmus">
            <div className="flex items-center justify-between gap-3">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <span>{dict.problems.topic[problem.topic]}</span>
                {problem.field && <span className="rounded-sm border border-line px-1.5 text-xs">{problem.field}</span>}
              </p>
              <span className="shrink-0 rounded-full border border-dashed border-muted-foreground px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                {copy.badge}
              </span>
            </div>
            <div className="mt-4 flex items-start gap-4">
              <span aria-hidden="true" className="block h-10 w-3.5 shrink-0 rounded-sm border border-dashed border-muted-foreground" />
              <div className="min-w-0 flex-1">
                <Link
                  to={`/${locale}/problems/${problem.id}`}
                  className="block font-semibold text-balance after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4"
                >
                  {problem.title}
                </Link>
                {/* A bullet that is only a question has nothing to add under its own title. */}
                {problem.summary !== problem.title && (
                  <p className="mt-1 line-clamp-4 text-sm text-muted-foreground">{problem.summary}</p>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
