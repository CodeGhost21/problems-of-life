import { getSession, postSession, type ApiResult } from "@/shared/api";
import type { CommunityProblem, Formalization, NewCommunityProblem, NewFormalization } from "../types";

/**
 * A community problem on the site's origin, with the cookie. The public read of an approved one is
 * GraphQL (lib/community-page.ts); a pending one is public too (the queue links to it) but is not in
 * GraphQL, so after the public read finds nothing, this asks. Its author also gets the screening.
 */
export function fetchOwnCommunityProblem(id: string): Promise<ApiResult<CommunityProblem>> {
  return getSession<CommunityProblem>(`/api/community/problems/${encodeURIComponent(id)}`);
}

/** Sends a problem for review. The reply is its new id. */
export function submitCommunityProblem(problem: NewCommunityProblem): Promise<ApiResult<{ id: string }>> {
  return postSession<{ id: string }>("/api/community/problems", problem);
}

const formalizationsPath = (id: string) => `/api/community/problems/${encodeURIComponent(id)}/formalizations` as const;

export function submitFormalization(id: string, draft: NewFormalization) {
  return postSession<Formalization>(formalizationsPath(id), draft);
}

export function fetchFormalizations(id: string) {
  return getSession<{ formalizations: Formalization[] }>(formalizationsPath(id));
}
