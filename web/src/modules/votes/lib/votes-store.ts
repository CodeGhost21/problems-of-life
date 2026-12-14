import { create } from "zustand";
import { persist } from "zustand/middleware";
import { persisted } from "@/shared/state";
import type { VoteTarget } from "../types";

/** One target's count and this account's vote, as the server last answered it in this visit. */
export interface LiveVote {
  votes: number;
  voted: boolean;
}

interface VotesState {
  /** The GitHub id the stored ids belong to; another account's sign-in starts afresh. */
  owner: number | null;
  /** What this account has voted for, by target: kept between visits, refreshed from the server. */
  mine: Record<VoteTarget, string[]>;
  /** Counts and votes changed in this visit, by "target:id", so every button for one target agrees. Not kept. */
  live: Record<string, LiveVote>;
  /** Replace the stored votes with the server's, for `owner`. */
  load: (owner: number, target: VoteTarget, ids: string[]) => void;
  /** Record one vote or its removal, with the count it left. */
  set: (target: VoteTarget, id: string, vote: LiveVote) => void;
  /** Signed out: forget whose votes these were. */
  clear: () => void;
}

const empty: Record<VoteTarget, string[]> = { problem: [], answer: [] };
export const liveKey = (target: VoteTarget, id: string) => `${target}:${id}`;

export const useVotesStore = create<VotesState>()(
  persist(
    (put) => ({
      owner: null,
      mine: empty,
      live: {},
      load: (owner, target, ids) =>
        put((s) => ({ owner, mine: { ...(s.owner === owner ? s.mine : empty), [target]: ids }, live: s.owner === owner ? s.live : {} })),
      set: (target, id, vote) =>
        put((s) => {
          const others = s.mine[target].filter((x) => x !== id);
          return {
            live: { ...s.live, [liveKey(target, id)]: vote },
            mine: { ...s.mine, [target]: vote.voted ? [...others, id] : others },
          };
        }),
      clear: () => put({ owner: null, mine: empty, live: {} }),
    }),
    persisted<VotesState, Pick<VotesState, "owner" | "mine">>("votes", 1, (s) => ({ owner: s.owner, mine: s.mine })),
  ),
);
