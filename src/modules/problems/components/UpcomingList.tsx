import type { Dictionary } from "@/shared/i18n/dictionaries";
import type { UpcomingProblem } from "../types";

interface UpcomingListProps {
  problems: UpcomingProblem[];
  dict: Pick<Dictionary, "problems">;
}

/** Problems still being stated: a blank, dashed strip, because there is nothing to dip yet. */
export function UpcomingList({ problems, dict }: UpcomingListProps) {
  const copy = dict.problems.upcoming;
  return (
    <ul className="space-y-6">
      {problems.map((problem) => (
        <li key={problem.id} className="flex items-start gap-4">
          <span aria-hidden="true" className="block h-10 w-3.5 shrink-0 rounded-sm border border-dashed border-muted" />
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
              <span>{dict.problems.topic[problem.topic]}</span>
              {problem.field && <span className="rounded-sm border border-line px-1.5 text-xs">{problem.field}</span>}
            </p>
            <p className="mt-1 font-semibold text-balance">{problem.title}</p>
            {/* A bullet that is only a question has nothing to add under its own title. */}
            {problem.summary !== problem.title && (
              <p className="mt-1 max-w-prose text-sm text-muted">{problem.summary}</p>
            )}
            <p className="mt-3 max-w-prose text-sm">
              <span className="font-semibold">{copy.waitingOn}:</span> {problem.waitingOn}{" "}
              <a href={problem.link} className="text-proved underline underline-offset-4">
                {problem.source ? copy.readSource : copy.follow}
              </a>
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
