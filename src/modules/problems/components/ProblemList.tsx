import { LitmusStrip, StatusBadge } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import type { Problem } from "../types";

interface ProblemListProps {
  problems: Problem[];
  dict: Pick<Dictionary, "status" | "home">;
}

export function ProblemList({ problems, dict }: ProblemListProps) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {problems.map((problem) => {
        const progress = 1 - problem.openSteps / problem.totalSteps;
        return (
          <li key={problem.id} className="flex items-center gap-4 py-4">
            <LitmusStrip status={problem.status} progress={progress} />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{problem.title}</p>
              <p className="text-sm text-muted">
                {problem.status === "open"
                  ? dict.home.openSteps.replace("{count}", String(problem.openSteps))
                  : problem.source}
                {problem.status === "open" && problem.agentsOn === 0 ? ` · ${dict.home.nobody}` : ""}
              </p>
            </div>
            <StatusBadge status={problem.status} label={dict.status[problem.status]} />
          </li>
        );
      })}
    </ul>
  );
}
