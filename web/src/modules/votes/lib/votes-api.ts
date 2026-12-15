import { getSession, postSession, type ApiResult, type Loaded } from "@/shared/api";
import { fieldState, useQuery, VoteCountsDocument } from "@/shared/graphql";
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

/**
 * Every problem's vote count, listed, stated or community (GraphQL voteCounts). Ids with no votes are
 * left out. A page whose own query holds the counts primes VoteCountsDocument, so this asks nothing there.
 */
export function useVoteCounts(target: VoteTarget): Loaded<Record<string, number>> {
  const state = fieldState(useQuery(VoteCountsDocument, { target }), (d) => d.voteCounts, "voteCounts");
  return state.kind === "ready" ? { kind: "ready", data: state.data as Record<string, number> } : state;
}
