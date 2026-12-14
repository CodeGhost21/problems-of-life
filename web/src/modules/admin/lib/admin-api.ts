import type { CommunityProblemSummary } from "@/modules/community";
import type { Payout } from "@/modules/wallet";
import { getSession, postSession, type ApiResult } from "@/shared/api";
import type { NewPayout } from "../types";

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

export async function fetchQueuedPayouts(): Promise<ApiResult<Payout[]>> {
  return unwrap<Payout>(await getSession("/api/admin/payouts?status=queued"), "payouts");
}

export function createPayout(payout: NewPayout): Promise<ApiResult<Payout>> {
  return postSession<Payout>("/api/admin/payouts", payout);
}

export function markPayoutSent(id: string, txHash: string): Promise<ApiResult<Payout>> {
  return postSession<Payout>(`/api/admin/payouts/${encodeURIComponent(id)}/sent`, { txHash });
}
