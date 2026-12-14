import { ArrowBigUp } from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router";
import { castVote } from "../lib/votes-api";
import { liveKey, useVotesStore } from "../lib/votes-store";
import type { VoteTarget } from "../types";

export interface VoteCopy {
  /** Read by screen readers before the count, e.g. "Upvote". */
  up: string;
  /** The same, once this account has voted: pressing again takes the vote back. */
  remove: string;
  signIn: string;
  failed: string;
}

interface VoteButtonProps {
  target: VoteTarget;
  id: string;
  votes: number;
  voted: boolean;
  copy: VoteCopy;
  /** The login page, coming back here. Shown when a vote needs a signed-in account. */
  loginHref: string;
  className?: string;
}

type Note = "none" | "signIn" | "failed";

/**
 * An upvote and its count. The count moves at once; if the server says no, it moves back and a short
 * note says why. `votes` and `voted` are what the page loaded; once this visit changes them, the votes
 * store holds the new values, so every button for the same target (the table, the problem page) agrees.
 */
export function VoteButton({ target, id, votes, voted, copy, loginHref, className = "" }: VoteButtonProps) {
  const live = useVotesStore((s) => s.live[liveKey(target, id)]);
  const setLive = useVotesStore((s) => s.set);
  const state = live ?? { votes, voted };
  const setState = (vote: { votes: number; voted: boolean }) => setLive(target, id, vote);
  const [note, setNote] = useState<Note>("none");
  const sending = useRef(false);

  const press = async () => {
    if (sending.current) return;
    sending.current = true;
    const before = state;
    const up = !before.voted;
    setState({ votes: Math.max(0, before.votes + (up ? 1 : -1)), voted: up });
    setNote("none");
    const result = await castVote(target, id, up);
    sending.current = false;
    if (result.ok) {
      setState({ votes: result.data.votes, voted: result.data.voted });
      return;
    }
    setState(before);
    setNote(result.error.kind === "unauthorized" ? "signIn" : "failed");
  };

  return (
    <span className={`inline-flex flex-col items-center gap-1 ${className}`}>
      <button
        type="button"
        onClick={press}
        aria-pressed={state.voted}
        className={`inline-flex min-h-11 min-w-11 flex-col items-center justify-center rounded-md border px-2 text-sm font-semibold tabular-nums transition-colors hover:border-litmus ${
          state.voted ? "border-litmus bg-litmus-soft text-litmus" : "border-line bg-surface text-ink"
        }`}
      >
        <ArrowBigUp aria-hidden className={`size-5 ${state.voted ? "fill-current" : ""}`} />
        <span className="sr-only">{state.voted ? copy.remove : copy.up}</span>
        <span>{state.votes}</span>
      </button>
      {note === "signIn" && (
        <Link to={loginHref} role="status" className="text-xs underline underline-offset-4">{copy.signIn}</Link>
      )}
      {note === "failed" && <span role="status" className="max-w-32 text-center text-xs text-muted-foreground">{copy.failed}</span>}
    </span>
  );
}
