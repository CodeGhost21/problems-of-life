import { useEffect, useState } from "react";
import { Badge, TableBody, TableCell, TableRow } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { apiUrl } from "@/shared/site";
import type { ProblemAnswers } from "../types";

// The answers sent with pol to one problem, read from the API in the browser so the page itself stays
// buildable ahead of time. If the API cannot be reached, it says so and keeps trying.

interface AnswersLiveProps {
  problemId: string;
  copy: Dictionary["answersLive"];
  locale: string;
}

type State = { kind: "loading" } | { kind: "unavailable" } | { kind: "ready"; data: ProblemAnswers };

export function AnswersLive({ problemId, copy, locale }: AnswersLiveProps) {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const response = await fetch(apiUrl(`/api/problems/${encodeURIComponent(problemId)}/answers?limit=50`), { cache: "no-store" });
        if (!response.ok) throw new Error(String(response.status));
        const data = (await response.json()) as ProblemAnswers;
        if (live) setState({ kind: "ready", data });
      } catch {
        if (live) setState((s) => (s.kind === "ready" ? s : { kind: "unavailable" }));
      }
    };
    void load();
    // Verdicts arrive within minutes: look again every 30 seconds while the page is in view, and at once
    // when it comes back into view. A tab in the background asks nothing.
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 30_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      live = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [problemId]);

  const message = (text: string) => (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={4} className="py-6 ps-0 whitespace-normal text-muted-foreground">{text}</TableCell>
    </TableRow>
  );

  if (state.kind === "loading") return <TableBody>{message(copy.loading)}</TableBody>;
  if (state.kind === "unavailable") return <TableBody>{message(copy.unavailable)}</TableBody>;
  if (!state.data.answers.length) return <TableBody>{message(copy.empty)}</TableBody>;

  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
  return (
    <TableBody>
      {state.data.answers.map((a) => {
        const credit = a.credit ? copy.credit[a.credit] : "";
        return (
          <TableRow key={a.seq} className="hover:bg-transparent">
            <TableCell className="ps-0 font-mono text-sm">#{a.seq}</TableCell>
            <TableCell className="font-mono text-sm">{a.handle}</TableCell>
            <TableCell className="text-sm text-muted-foreground">{date.format(new Date(a.receivedAt))}</TableCell>
            <TableCell className="text-sm whitespace-normal">
              <Badge variant="outline" className="rounded-sm">{copy.status[a.status]}</Badge>
              {credit && (
                <span className="ms-2">
                  {credit}
                  {a.provisional && <span className="text-muted-foreground"> ({copy.provisional})</span>}
                </span>
              )}
            </TableCell>
          </TableRow>
        );
      })}
    </TableBody>
  );
}
