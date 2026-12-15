// A problem's pieces: the plan that breaks it down, who wrote it, every piece with its status, and
// plainly what the verifier does not check. With no plan yet, how to write one.

import { Link } from "react-router";
import { CodeBlock } from "@/shared/design-system";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { newTab, repoUrl } from "@/shared/site";
import type { Problem } from "../types";
import { StatusMark } from "./StatusMark";
import { localePath } from "@/shared/i18n";

interface ProblemPiecesProps {
  problem: Problem;
  pieces: Problem[];
  dict: Pick<Dictionary, "status" | "problem">;
  locale: Locale;
}

const say = (text: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((out, [key, value]) => out.replaceAll(`{${key}}`, String(value)), text);

export function ProblemPieces({ problem, pieces, dict, locale }: ProblemPiecesProps) {
  const copy = dict.problem.pieces;
  const guideUrl = `${repoUrl}/blob/main/docs/reductions.md`;

  if (!problem.plan) {
    return (
      <div className="max-w-prose">
        <p className="font-semibold">{copy.noneTitle}</p>
        <p className="mt-2 text-muted-foreground">{copy.noneBody}</p>
        <a {...newTab} href={guideUrl} className="mt-3 inline-block text-sm font-semibold text-proved underline underline-offset-4">
          {copy.guide}
        </a>
      </div>
    );
  }

  const { proved, total } = problem.pieces;
  const by = problem.reduction;
  return (
    <div className="space-y-8">
      <div className="max-w-prose">
        <p className="text-muted-foreground">{copy.lede}</p>
        <div className="mt-4 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-litmus-soft ring-1 ring-line" aria-hidden>
            <div className="h-full bg-proved" style={{ width: `${total ? (proved / total) * 100 : 0}%` }} />
          </div>
          <p className="text-sm font-semibold whitespace-nowrap tabular-nums">{say(copy.progress, { proved, total })}</p>
        </div>
        {by && (
          <p className="mt-2 text-sm text-muted-foreground">
            <Link to={localePath(locale, `/u/${encodeURIComponent(by.by)}`)} className="underline underline-offset-4">
              {say(copy.by, { handle: by.by })}
            </Link>
            {by.pr !== null && (
              <>
                {" "}
                <a {...newTab} href={`${repoUrl}/pull/${by.pr}`} className="underline underline-offset-4">{say(copy.pr, { pr: by.pr })}</a>
              </>
            )}
          </p>
        )}
      </div>

      <ol className="divide-y divide-line border-y border-line">
        {pieces.map((piece, i) => (
          <li key={piece.id} className="flex items-start gap-4 py-3">
            <span className="w-6 pt-2 text-end text-sm text-muted-foreground tabular-nums">{i + 1}</span>
            <span className="w-28 shrink-0">
              <StatusMark status={piece.status} label={dict.status[piece.status]} />
            </span>
            <div className="min-w-0">
              <Link to={localePath(locale, `/problems/${piece.id}`)} className="font-semibold hover:underline hover:underline-offset-4">{piece.title}</Link>
              {piece.gap && <p className="mt-1 truncate font-mono text-xs text-muted-foreground">{piece.gap}</p>}
              {piece.pieces.total > 0 && (
                <p className="mt-1 text-xs font-semibold text-litmus">{say(copy.progress, piece.pieces)}</p>
              )}
            </div>
          </li>
        ))}
      </ol>

      <p className="max-w-prose border-s-4 border-refuted ps-4 text-sm">{copy.honest}</p>

      <div>
        <h3 className="font-display text-lg font-bold">{copy.plan}</h3>
        <p className="mt-1 max-w-prose text-sm text-muted-foreground">{copy.planBody}</p>
        <CodeBlock python source={problem.plan} className="mt-4 max-h-[28rem]" />
      </div>
    </div>
  );
}
