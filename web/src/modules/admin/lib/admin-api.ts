import type { CommunityProblemSummary } from "@/modules/community";
import { getSession, postSession, type ApiResult } from "@/shared/api";
import type { AdminPayout, NewPayout } from "../types";

// The contract names these lists' items but not their wrapper, so take a bare array or { key: [...] }.
const unwrap = <T,>(result: ApiResult<unknown>, key: string): ApiResult<T[]> => {
  if (!result.ok) return result;
  const data = result.data as Record<string, unknown> | unknown[];
  return { ok: true, data: (Array.isArray(data) ? data : (data?.[key] as T[] | undefined) ?? []) as T[] };
};

export async function fetchPendingProblems(): Promise<ApiResult<CommunityProblemSummary[]>> {
  return unwrap<CommunityProblemSummary>(await getSession("/api/community/problems?status=pending"), "problems");
}

export function reviewProblem(id: string, status: "approved" | "rejected", note: string): Promise<ApiResult<unknown>> {
  return postSession(`/api/admin/community/problems/${encodeURIComponent(id)}`, note ? { status, note } : { status });
}

export async function fetchPayouts(): Promise<ApiResult<AdminPayout[]>> {
  return unwrap<AdminPayout>(await getSession("/api/admin/payouts"), "payouts");
}

export function createPayout(payout: NewPayout): Promise<ApiResult<AdminPayout>> {
  return postSession<AdminPayout>("/api/admin/payouts", payout);
}

/** Failed payouts only: sends the Stripe Transfer again. */
export function retryPayout(id: string): Promise<ApiResult<AdminPayout>> {
  return postSession<AdminPayout>(`/api/admin/payouts/${encodeURIComponent(id)}/retry`, {});
}

/** Failed payouts only: gives the amount back to the problem's pool. */
export function cancelPayout(id: string): Promise<ApiResult<AdminPayout>> {
  return postSession<AdminPayout>(`/api/admin/payouts/${encodeURIComponent(id)}/cancel`, {});
}
