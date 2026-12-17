import { fieldState, LeaderboardRowsDocument, useQuery } from "@/shared/graphql";

/** The people with the most first proofs in a period (`24h`, `7d` or `all`), as the mini board shows them (`problems` counts proofs). */
export function useTopSolvers(window: string, limit = 5) {
  const query = useQuery(LeaderboardRowsDocument, { sort: "firstProofs", window }, { ttl: "max-age" });
  const state = fieldState(query, (data) => data.leaderboard, "leaderboard");
  if (state.kind !== "ready") return state;
  const rows = (state.data?.rows ?? []).filter((row) => row.firstProofs > 0).slice(0, limit);
  return { kind: "ready" as const, data: rows.map((row) => ({ handle: row.handle, problems: row.firstProofs, points: row.points ?? 0 })) };
}
