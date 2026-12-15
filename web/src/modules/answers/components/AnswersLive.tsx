import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useMyVotes, VoteButton } from "@/modules/votes";
import { Badge, Skeleton, TableBody, TableCell, TableRow } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { apiUrl } from "@/shared/site";
import { rankAnswers } from "../lib/rank-answers";
import type { ProblemAnswers } from "../types";

// The answers sent with pol to one problem, read from the API in the browser so the page itself stays
// buildable ahead of time. If the API cannot be reached, it says so and keeps trying.

interface AnswersLiveProps {
  problemId: string;
  copy: Dictionary["answersLive"];
  votesCopy: Dictionary["votes"];
  locale: string;
  /** The login page, coming back here, for a vote that needs an account. */
  loginHref: string;
  /** A person's profile page, from their handle. */
  profileHref: (handle: string) => string;
  /** "Show older answers". */
  olderLabel: string;
}

type State = { kind: "loading" } | { kind: "unavailable" } | { kind: "ready"; data: ProblemAnswers };

const PAGE = 50;
const answersPath = (problemId: string, before?: number) =>
  apiUrl(`/api/problems/${encodeURIComponent(problemId)}/answers?limit=${PAGE}${before ? `&before=${before}` : ""}`);

export function AnswersLive({ problemId, copy, votesCopy, locale, loginHref, profileHref, olderLabel }: AnswersLiveProps) {
  const [state, setState] = useState<State>({ kind: "loading" });
  // Older pages, loaded on request and kept below the newest page, which refreshes on its own.
  const [older, setOlder] = useState<{ rows: ProblemAnswers["answers"]; next: number | null; busy: boolean }>({ rows: [], next: null, busy: false });
  const voted = useMyVotes("answer");

  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const response = await fetch(answersPath(problemId), { cache: "no-store" });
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
      <TableCell colSpan={5} className="py-6 ps-0 whitespace-normal text-muted-foreground">{text}</TableCell>
    </TableRow>
  );

  if (state.kind === "loading") return <LoadingRows label={copy.loading} />;
  if (state.kind === "unavailable") return <TableBody>{message(copy.unavailable)}</TableBody>;
  if (!state.data.answers.length) return <TableBody>{message(copy.empty)}</TableBody>;

  // The cursor for the next older page: from the last page loaded, or else from the newest page.
  const next = older.rows.length ? older.next : (state.data.nextBefore ?? null);
  const loadOlder = async () => {
    if (next === null) return;
    setOlder((o) => ({ ...o, busy: true }));
    try {
      const response = await fetch(answersPath(problemId, next), { cache: "no-store" });
      if (!response.ok) throw new Error(String(response.status));
      const page = (await response.json()) as ProblemAnswers;
      setOlder((o) => ({ rows: [...o.rows, ...page.answers], next: page.nextBefore ?? null, busy: false }));
    } catch {
      setOlder((o) => ({ ...o, busy: false }));
    }
  };
  const seen = new Set(state.data.answers.map((a) => a.seq));
  const rows = [...rankAnswers(state.data.answers), ...older.rows.filter((a) => !seen.has(a.seq))];

  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
  return (
    <TableBody>
      {rows.map((a) => {
        const credit = a.credit ? copy.credit[a.credit] : "";
        const id = String(a.seq); // an answer's vote id is its receipt number
        const isVoted = voted.has(id);
        return (
          <TableRow key={a.seq} className="hover:bg-transparent">
            <TableCell className="py-3 ps-0 font-mono text-sm">
              <Link to={profileHref(a.handle)} className="font-semibold underline-offset-4 hover:underline">{a.handle}</Link>
            </TableCell>
            <TableCell className="text-sm whitespace-normal">
              <Badge variant="outline" className="rounded-sm">{copy.status[a.status]}</Badge>
              {credit && (
                <span className="mt-1 block">
                  {credit}
                  {a.provisional && <span className="text-muted-foreground"> ({copy.provisional})</span>}
                </span>
              )}
            </TableCell>
            <TableCell className="text-sm text-muted-foreground">{date.format(new Date(a.receivedAt))}</TableCell>
            <TableCell className="font-mono text-sm">#{a.seq}</TableCell>
            <TableCell className="py-2">
              <VoteButton key={`${id}:${isVoted}`} target="answer" id={id} votes={a.votes ?? 0} voted={isVoted} copy={votesCopy} loginHref={loginHref} />
            </TableCell>
          </TableRow>
        );
      })}
      {next !== null && (
        <TableRow className="hover:bg-transparent">
          <TableCell colSpan={5} className="py-4 ps-0">
            <button
              type="button"
              disabled={older.busy}
              onClick={() => void loadOlder()}
              className="inline-flex min-h-10 items-center rounded-md border border-line bg-surface px-4 text-sm font-semibold hover:border-litmus disabled:opacity-60"
            >
              {olderLabel}
            </button>
          </TableCell>
        </TableRow>
      )}
    </TableBody>
  );
}

/**
 * Rows shaped like the answers', while they load: the upvote, the receipt number, the handle, the date
 * and the verdict badge. The words are for screen readers only.
 */
function LoadingRows({ label }: { label: string }) {
  const handles = ["w-24", "w-16", "w-28"];
  return (
    <TableBody aria-busy>
      {handles.map((width, i) => (
        <TableRow key={width} className="hover:bg-transparent">
          <TableCell className="py-2 ps-0 text-sm">
            {i === 0 && <span role="status" className="sr-only">{label}</span>}
            <Skeleton inline className={`h-3.5 ${width}`} />
          </TableCell>
          <TableCell className="text-sm"><Skeleton inline className="h-5 w-20" /></TableCell>
          <TableCell className="text-sm"><Skeleton inline className="h-3.5 w-32" /></TableCell>
          <TableCell className="text-sm"><Skeleton inline className="h-3.5 w-8" /></TableCell>
          <TableCell className="py-2"><Skeleton className="size-11" /></TableCell>
        </TableRow>
      ))}
    </TableBody>
  );
}
