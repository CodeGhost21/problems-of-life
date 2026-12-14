// The problems as rows of a table, not cards: one line each, so a page of 25 fits on a screen and the
// numbers line up. On a phone the number columns fold into a line under the title.

import { Link } from "react-router";
import { Badge } from "@/shared/design-system";
import { formatCents } from "@/shared/api";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import type { CatalogRow } from "../lib/catalog";
import { StatusMark } from "./StatusMark";

export type CatalogCopy = Dictionary["problems"]["catalog"];

interface ProblemTableProps {
  rows: CatalogRow[];
  copy: CatalogCopy;
  topics: Record<string, string>;
  locale: Locale;
  /** A parent's title, for "Piece of …". */
  titleOf: (id: string) => string;
  /** False while the API's numbers are not in: the number columns then show a dash. */
  live: boolean;
  /** Fewer columns, for short lists inside other pages (the dashboard, the join guide). */
  compact?: boolean;
}

export const problemHref = (locale: Locale, row: Pick<CatalogRow, "id" | "source">): string =>
  row.source === "community" ? `/${locale}/community/${row.id}` : `/${locale}/problems/${row.id}`;

export function ProblemTable({ rows, copy, topics, locale, titleOf, live, compact = false }: ProblemTableProps) {
  const number = new Intl.NumberFormat(locale);
  const count = (n: number) => (live ? number.format(n) : "—");
  const money = (cents: number) => (!live ? "—" : cents > 0 ? formatCents(cents, locale) : "—");
  const head = "py-3 pe-4 text-xs font-semibold tracking-wide text-muted-foreground uppercase";
  const numbers = compact ? "hidden" : "hidden md:table-cell";

  return (
    <table className="w-full table-fixed border-collapse text-start">
      <thead className="border-b border-line">
        <tr>
          <th scope="col" className={`${head} w-36 text-start max-sm:w-12`}>
            <span className="max-sm:sr-only">{copy.columns.status}</span>
          </th>
          <th scope="col" className={`${head} text-start`}>{copy.columns.problem}</th>
          <th scope="col" className={`${head} ${numbers} w-24 text-end`}>{copy.columns.answers}</th>
          <th scope="col" className={`${head} ${numbers} w-20 text-end`}>{copy.columns.votes}</th>
          <th scope="col" className={`${head} ${numbers} w-28 text-end`}>{copy.columns.bounty}</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {rows.map((row) => {
          const statusLabel = copy.statuses[row.status];
          const progress = row.pieces.total ? Math.max(0.15, row.pieces.proved / row.pieces.total) : 0.15;
          return (
            <tr key={row.id} className="group align-top hover:bg-band/60">
              <td className="py-3 pe-4">
                <span className="sm:hidden">
                  <StatusMark status={row.status} label={statusLabel} progress={progress} badge={false} />
                  <span className="sr-only">{statusLabel}</span>
                </span>
                <span className="max-sm:hidden">
                  <StatusMark status={row.status} label={statusLabel} progress={progress} />
                </span>
              </td>
              <td className="min-w-0 py-3 pe-4">
                <Link to={problemHref(locale, row)} className="font-semibold text-balance group-hover:underline group-hover:underline-offset-4">
                  {row.title}
                </Link>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                  <span className="sm:hidden">{statusLabel}</span>
                  {row.topic && <span>{topics[row.topic] ?? row.topic}</span>}
                  {row.field && <span className="truncate">{row.field}</span>}
                  {row.test && <Badge variant="outline" className="rounded-sm">{copy.test}</Badge>}
                  {row.source === "community" && <Badge variant="outline" className="rounded-sm">{copy.community}</Badge>}
                  {row.parent && <span>{copy.pieceOf.replace("{title}", titleOf(row.parent))}</span>}
                  {row.pieces.total > 0 && (
                    <span className="font-semibold text-litmus">
                      {copy.pieces.replace("{proved}", String(row.pieces.proved)).replace("{total}", String(row.pieces.total))}
                    </span>
                  )}
                  {/* The numbers, folded under the title where their columns are hidden. */}
                  {live && (
                    <span className={compact ? "" : "md:hidden"}>
                      {copy.columns.answers} {count(row.answers)} · {copy.columns.votes} {count(row.votes)}
                      {row.bountyCents > 0 && <span className="font-semibold text-proved"> · {money(row.bountyCents)}</span>}
                    </span>
                  )}
                </p>
                {!compact && row.summary && !row.summary.startsWith(row.title.replace(/[….]+$/, "").slice(0, 40)) && <p className="mt-1 truncate text-sm text-muted-foreground max-sm:hidden">{row.summary}</p>}
              </td>
              <td className={`${numbers} py-3 pe-4 text-end tabular-nums`}>{count(row.answers)}</td>
              <td className={`${numbers} py-3 pe-4 text-end tabular-nums`}>{count(row.votes)}</td>
              <td className={`${numbers} py-3 pe-4 text-end font-semibold tabular-nums ${row.bountyCents > 0 ? "text-proved" : "text-muted-foreground"}`}>
                {money(row.bountyCents)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
