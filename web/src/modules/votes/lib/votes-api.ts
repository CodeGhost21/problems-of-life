import { getSession, postSession, type ApiResult } from "@/shared/api";
import type { VoteResult, VoteTarget } from "../types";

/** Votes for a problem or an answer (`up: true`), or takes the vote back (`up: false`). */
export function castVote(target: VoteTarget, id: string, up: boolean): Promise<ApiResult<VoteResult>> {
  return postSession<VoteResult>("/api/votes", { target, id, up });
}

/** The ids this account has voted for. Empty when signed out, offline, or votes are off. */
export async function fetchMyVotes(target: VoteTarget): Promise<Set<string>> {
  const result = await getSession<{ ids: string[] }>(`/api/votes/mine?target=${target}`);
  return new Set(result.ok ? result.data.ids : []);
}
