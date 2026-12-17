import type { BoardWindow } from "./top-submitters";
import { fieldState, TopFormalizersDocument, useQuery } from "@/shared/graphql";

/**
 * The worker's formalization ranking. The server ranks formalizers over all time only (the schema copy in
 * graphql/schema has no period argument), so `approximate` is true for a shorter range: the rows are
 * still all-time, and the board says so.
 */
export function useTopFormalizers(window: BoardWindow = "all") {
  const query = useQuery(TopFormalizersDocument, {}, { ttl: "max-age" });
  return { state: fieldState(query, (data) => data.topFormalizers, "topFormalizers"), approximate: window !== "all" };
}
