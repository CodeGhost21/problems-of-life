import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { buildCatalog } from "../lib/catalog";
import type { Problem } from "../types";
import { ProblemTable } from "./ProblemTable";

interface ProblemShortListProps {
  problems: Problem[];
  dict: Pick<Dictionary, "problems">;
  locale: Locale;
  /** At most this many rows; the page links to the full table for the rest. */
  limit?: number;
}

/** A few listed problems in the same table as /problems, without the number columns. */
export function ProblemShortList({ problems, dict, locale, limit = 8 }: ProblemShortListProps) {
  if (!problems.length) return <p className="text-muted-foreground">{dict.problems.catalog.empty}</p>;
  const rows = buildCatalog(problems, [], null).slice(0, limit);
  const titles = new Map(problems.map((problem) => [problem.id, problem.title]));
  return (
    <ProblemTable
      rows={rows}
      copy={dict.problems.catalog}
      topics={dict.problems.topic}
      locale={locale}
      titleOf={(id) => titles.get(id) ?? id}
      live={false}
      compact
    />
  );
}
