import { useEffect, useMemo } from "react";
import { useSession } from "@/modules/account";
import type { VoteTarget } from "../types";
import { fetchMyVotes } from "./votes-api";
import { useVotesStore } from "./votes-store";

const none: ReadonlySet<string> = new Set();

/**
 * The ids the signed-in account has voted for. The stored ones show at once (votes-store, kept between
 * visits); the server's replace them once per mount. Empty when signed out, and the store forgets them.
 */
export function useMyVotes(target: VoteTarget): ReadonlySet<string> {
  const session = useSession();
  const owner = session.kind === "signed-in" ? session.user.id : null;
  const stored = useVotesStore((s) => (owner !== null && s.owner === owner ? s.mine[target] : null));

  useEffect(() => {
    if (session.kind === "signed-out") useVotesStore.getState().clear();
    if (owner === null) return;
    let live = true;
    fetchMyVotes(target).then((found) => live && useVotesStore.getState().load(owner, target, [...found]));
    return () => {
      live = false;
    };
  }, [session.kind, owner, target]);

  return useMemo(() => (stored ? new Set(stored) : none), [stored]);
}
