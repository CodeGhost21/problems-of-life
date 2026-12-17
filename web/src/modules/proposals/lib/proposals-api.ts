import { getSession, postSession, type ApiResult } from "@/shared/api";
import type { ProposedProblem, Formalization, NewProposedProblem, NewFormalization } from "../types";

/**
 * A proposed problem on the site's origin, with the cookie. The public read of an approved one is
 * GraphQL (lib/proposed-page.ts); a pending one is public too (the queue links to it) but is not in
 * GraphQL, so after the public read finds nothing, this asks. Its author also gets the screening.
 */
export function fetchOwnProposedProblem(id: string): Promise<ApiResult<ProposedProblem>> {
  return getSession<ProposedProblem>(`/api/problems/proposed/${encodeURIComponent(id)}`);
}

/** Sends a problem for review. The reply is its new id. */
export function submitProposedProblem(problem: NewProposedProblem): Promise<ApiResult<{ id: string }>> {
  return postSession<{ id: string }>("/api/problems", problem);
}

const formalizationsPath = (id: string) => `/api/problems/proposed/${encodeURIComponent(id)}/formalizations` as const;

export function submitFormalization(id: string, draft: NewFormalization) {
  return postSession<Formalization>(formalizationsPath(id), draft);
}

export function fetchFormalizations(id: string) {
  return getSession<{ formalizations: Formalization[] }>(formalizationsPath(id));
}
