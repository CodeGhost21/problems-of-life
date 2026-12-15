import { Link } from "react-router";
import { CodeBlock } from "@/shared/design-system";
import { localePath, type Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { newTab, repoUrl } from "@/shared/site";
import type { Problem } from "../types";
import { StatusMark } from "./StatusMark";

interface ProblemPiecesProps {
  problem: Problem;
  related: ReadonlyMap<string, Problem>;
  dict: Pick<Dictionary, "status" | "problem">;
  locale: Locale;
}

function progress(template: string, { proved, total }: Problem["pieces"]) {
  return template.replace("{proved}", String(proved)).replace("{total}", String(total));
}

export function ProblemPieces({ problem, related, dict, locale }: ProblemPiecesProps) {
  const copy = dict.problem.pieces;

  if (!problem.plan) {
    return (
      <div className="rounded-lg border border-line bg-surface p-4 sm:p-5">
        <p className="font-semibold">{copy.noneTitle}</p>
        <p className="mt-2 max-w-prose text-sm text-muted-foreground">{copy.noneBody}</p>
        <a {...newTab} href={`${repoUrl}/blob/main/docs/reductions.md`} className="mt-3 inline-block text-sm font-semibold text-proved underline underline-offset-4">
          {copy.guide}
        </a>
      </div>
    );
  }

  const { proved, total } = problem.pieces;
  const percentage = total ? (proved / total) * 100 : 0;
  return (
    <div className="space-y-5">
      <p className="max-w-prose text-muted-foreground">{copy.planBody}</p>
      <CodeBlock python source={problem.plan} className="max-h-[32rem]" />

      {problem.children.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
            <h3 className="font-display text-lg font-bold">{copy.list}</h3>
            <div className="flex flex-wrap items-center gap-3">
              <span className="h-1.5 w-20 overflow-hidden rounded-full bg-litmus-soft ring-1 ring-line sm:w-28" aria-hidden>
                <span className="block h-full bg-proved" style={{ width: `${percentage}%` }} />
              </span>
              <span className="text-sm font-semibold tabular-nums">{progress(copy.progress, problem.pieces)}</span>
            </div>
          </div>
          <ul className="divide-y divide-line">
            {problem.children.map((id) => {
              const piece = related.get(id);
              return (
                <li key={id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
                  <div className="min-w-0">
                    <Link to={localePath(locale, `/problems/${id}`)} className="font-semibold wrap-anywhere underline-offset-4 hover:underline">
                      {piece?.title ?? id}
                    </Link>
                    {piece && piece.pieces.total > 0 && (
                      <p className="mt-1 text-xs text-muted-foreground">{progress(copy.progress, piece.pieces)}</p>
                    )}
                  </div>
                  {piece && <StatusMark status={piece.status} label={dict.status[piece.status]} />}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <p className="max-w-prose border-s-2 border-line ps-3 text-sm text-muted-foreground">{copy.honest}</p>
    </div>
  );
}
