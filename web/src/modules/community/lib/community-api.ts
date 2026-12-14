import { getPublic, getSession, postSession, type ApiResult } from "@/shared/api";
import type { CommunityProblem, NewCommunityProblem } from "../types";

/**
 * One community problem. Approved ones are public, read through apiUrl(). A pending one is visible
 * only to its author and admins, which takes the cookie: after a public 404, ask the site's origin.
 */
export async function fetchCommunityProblem(id: string): Promise<ApiResult<CommunityProblem>> {
  const path: `/api/${string}` = `/api/community/problems/${encodeURIComponent(id)}`;
  const result = await getPublic<CommunityProblem>(path);
  const missing = !result.ok && result.error.kind === "http" && result.error.status === 404;
  return missing ? getSession<CommunityProblem>(path) : result;
}

/** Sends a problem for review. The reply is its new id. */
export function submitCommunityProblem(problem: NewCommunityProblem): Promise<ApiResult<{ id: string }>> {
  return postSession<{ id: string }>("/api/community/problems", problem);
}
