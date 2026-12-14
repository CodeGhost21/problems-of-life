import { useEffect, useState } from "react";
import { TableBody, TableCell, TableRow } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { apiUrl } from "@/shared/site";
import type { LeaderboardRow } from "../types";

// Rows of the leaderboard, read from the API in the browser (the page stays buildable ahead of time).
// Columns: rank, who, proved, refuted, answers sent. Refutations are not checked yet, so that column says "—".

interface LeaderboardLiveProps {
  copy: Pick<Dictionary["leaderboard"], "empty" | "unavailable" | "loading" | "formerName">;
  columns: number;
}

type State = { kind: "loading" } | { kind: "unavailable" } | { kind: "ready"; rows: LeaderboardRow[] };

export function LeaderboardLive({ copy, columns }: LeaderboardLiveProps) {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let live = true;
    fetch(apiUrl("/api/leaderboard"), { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((body: { rows: LeaderboardRow[] }) => live && setState({ kind: "ready", rows: body.rows }))
      .catch(() => live && setState({ kind: "unavailable" }));
    return () => {
      live = false;
    };
  }, []);

  const message = (text: string) => (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={columns} className="py-10 ps-0 whitespace-normal text-muted-foreground">{text}</TableCell>
    </TableRow>
  );
  const body = "[&_tr:last-child]:border-b";

  if (state.kind === "loading") return <TableBody className={body}>{message(copy.loading)}</TableBody>;
  if (state.kind === "unavailable") return <TableBody className={body}>{message(copy.unavailable)}</TableBody>;
  if (!state.rows.length) return <TableBody className={body}>{message(copy.empty)}</TableBody>;
  return (
    <TableBody className={body}>
      {state.rows.map((row) => (
        <TableRow key={row.githubId} className="hover:bg-transparent">
          <TableCell className="py-3 ps-0 pe-4 font-mono">{row.rank}</TableCell>
          <TableCell className="py-3 pe-4 font-mono">
            {row.handle}
            {row.renamed ? <span className="ms-2 font-sans text-muted-foreground">{copy.formerName}</span> : null}
          </TableCell>
          <TableCell className="py-3 pe-4 text-end">{row.proved}</TableCell>
          <TableCell className="py-3 pe-4 text-end text-muted-foreground">—</TableCell>
          <TableCell className="py-3 pe-4 text-end">{row.sent}</TableCell>
        </TableRow>
      ))}
    </TableBody>
  );
}
