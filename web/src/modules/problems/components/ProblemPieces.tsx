import { useMemo } from "react";
import { Link } from "react-router";
import { CodeViewer, type CodeFile } from "@/shared/design-system";
import { localePath, type Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { CatalogProgramDocument, graphql } from "@/shared/graphql";
import { apiUrl, newTab, repoUrl } from "@/shared/site";
import type { Problem } from "../types";
import { StatusMark } from "./StatusMark";

interface ProblemPiecesProps {
  problem: Problem;
  related: ReadonlyMap<string, Problem>;
  dict: Pick<Dictionary, "status" | "problem" | "codeViewer">;
  locale: Locale;
}

function progress(template: string, { proved, total }: Problem["pieces"]) {
  return template.replace("{proved}", String(proved)).replace("{total}", String(total));
}

const programPath = (id: string) => `/api/catalog/${encodeURIComponent(id)}/problem.totum.py` as const;

/** A listed problem's program, fetched when its file is opened (answer-protocol section 10). */
async function loadProgram(id: string): Promise<string> {
  const result = await graphql.request(CatalogProgramDocument, { id });
  if (!result.ok) throw new Error(result.error.kind);
  if (result.data.catalogProgram === null) throw new Error(result.errors[0]?.error.kind ?? "http");
  return result.data.catalogProgram;
}

/**
 * The source of a reduction, one folder per problem: the parent's folder holds the plan,
 * reduction.totum.py (the main file, starred), and the parent's own program; each piece's folder holds
 * its program. The plan comes with the problem; each program is fetched when it is opened.
 */
export function reductionFiles(problem: Pick<Problem, "id" | "plan" | "children">): CodeFile[] {
  const program = (id: string): CodeFile => ({ path: `${id}/problem.totum.py`, loader: () => loadProgram(id), rawHref: apiUrl(programPath(id)) });
  return [
    ...(problem.plan === null ? [] : [{ path: `${problem.id}/reduction.totum.py`, text: problem.plan, main: true }]),
    program(problem.id),
    ...problem.children.map(program),
  ];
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

  return <ReductionPlan problem={problem} plan={problem.plan} related={related} dict={dict} locale={locale} />;
}

function ReductionPlan({ problem, plan, related, dict, locale }: ProblemPiecesProps & { plan: string }) {
  const copy = dict.problem.pieces;
  const files = useMemo(() => reductionFiles({ id: problem.id, plan, children: problem.children }), [problem.id, plan, problem.children]);
  const { proved, total } = problem.pieces;
  const percentage = total ? (proved / total) * 100 : 0;
  return (
    <div className="space-y-5">
      <p className="max-w-prose text-muted-foreground">{copy.planBody}</p>
      <CodeViewer key={problem.id} files={files} copy={dict.codeViewer} label={copy.viewer} />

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
