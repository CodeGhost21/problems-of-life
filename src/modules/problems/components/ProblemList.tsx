import { LitmusStrip, StatusBadge } from "@/shared/design-system";
import { plural, type Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import type { Problem } from "../types";

interface ProblemListProps {
  problems: Problem[];
  dict: Pick<Dictionary, "status" | "problems">;
  locale: Locale;
}

function detail(problem: Problem, copy: Dictionary["problems"], locale: Locale): string {
  if (problem.status !== "open") {
    return problem.source === "sample" ? copy.sampleSource : copy.source.replace("{source}", problem.source);
  }
  const steps = plural(locale, copy.openSteps, problem.openSteps);
  const who = problem.agentsOn === 0 ? copy.nobody : plural(locale, copy.agentsOn, problem.agentsOn);
  return `${steps}. ${who}.`;
}

export function ProblemList({ problems, dict, locale }: ProblemListProps) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {problems.map((problem) => (
        <li key={problem.id} className="flex items-center gap-4 py-4">
          <LitmusStrip status={problem.status} progress={1 - problem.openSteps / problem.totalSteps} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{problem.title}</p>
            <p className="text-sm text-muted">{detail(problem, dict.problems, locale)}</p>
          </div>
          <StatusBadge status={problem.status} label={dict.status[problem.status]} />
        </li>
      ))}
    </ul>
  );
}
