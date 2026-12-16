import { fieldState, TopFormalizersDocument, useQuery } from "@/shared/graphql";

/** Read the worker's all-time formalization ranking. */
export function useTopFormalizers() {
  const query = useQuery(TopFormalizersDocument, {}, { ttl: "max-age" });
  return fieldState(query, (data) => data.topFormalizers, "topFormalizers");
}
