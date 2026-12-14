import { useEffect, useState } from "react";
import { useSession } from "@/modules/account";
import type { VoteTarget } from "../types";
import { fetchMyVotes } from "./votes-api";

const none: ReadonlySet<string> = new Set();

/**
 * The ids the signed-in account has voted for, read once per mount. Empty when signed out, so nobody
 * is asked for a session they do not have.
 */
export function useMyVotes(target: VoteTarget): ReadonlySet<string> {
  const session = useSession();
  const [ids, setIds] = useState<ReadonlySet<string>>(none);
  const signedIn = session.kind === "signed-in";

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    fetchMyVotes(target).then((found) => live && setIds(found));
    return () => {
      live = false;
    };
  }, [signedIn, target]);

  return signedIn ? ids : none;
}
