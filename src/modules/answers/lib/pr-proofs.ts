import "server-only";
import { z } from "zod";
import type { WorkflowIdentity } from "@/shared/server/auth/oidc";
import { collections } from "@/shared/server/db/collections";
import { ApiError } from "@/shared/server/http";
import { log } from "@/shared/server/log";
import { catalogProblem } from "./catalog";
import { recomputeCredits } from "./credits";

// Proved answers from the pull-request flow (docs/answer-protocol.md 5.4). judge-answer.yml reports each
// one it merges, with the time GitHub received the commit: from then the proof was public, so a pol
// answer that arrived later cannot take its credit. Only real problems: pipeline tests give no credit.

const body = z.object({
  problem: z.string().regex(/^[a-z0-9][a-z0-9-]{0,62}$/),
  pr: z.number().int().min(1).max(100_000_000),
  sha: z.string().regex(/^[0-9a-f]{40}$/),
  githubId: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  handle: z.string().regex(/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/),
  at: z.iso.datetime({ offset: true }),
  certFingerprint: z.string().regex(/^[0-9a-f]{64}$/).nullable().optional(),
});

const MAX_AGE_MS = 30 * 86_400_000;
const MAX_AHEAD_MS = 5 * 60_000;

export async function recordPrProof(identity: WorkflowIdentity, raw: unknown): Promise<{ recorded: boolean; problem: string }> {
  const parsed = body.safeParse(raw);
  if (!parsed.success) throw new ApiError(400, "bad_request", "The report does not match docs/answer-protocol.md 5.4.");
  const report = parsed.data;
  const problem = catalogProblem(report.problem);
  if (!problem) throw new ApiError(404, "unknown_problem", `There is no problem "${report.problem}".`);
  if (problem.kind !== "problem") return { recorded: false, problem: problem.id };
  const at = new Date(report.at);
  const now = Date.now();
  if (at.getTime() > now + MAX_AHEAD_MS || at.getTime() < now - MAX_AGE_MS) {
    throw new ApiError(400, "bad_request", "`at` must be the check run's time, within the last 30 days.");
  }
  const { prProofs } = await collections();
  const id = `${report.pr}:${report.sha}`;
  const out = await prProofs.updateOne(
    { _id: id },
    {
      $setOnInsert: {
        problem: problem.id,
        pr: report.pr,
        sha: report.sha,
        githubId: report.githubId,
        handle: report.handle,
        at,
        certFingerprint: report.certFingerprint ?? null,
        reportedAt: new Date(),
        creditedAt: null,
      },
    },
    { upsert: true },
  );
  if (out.upsertedCount) log.info("pull request proof recorded", { problem: problem.id, pr: report.pr, run: identity.runId });
  try {
    await recomputeCredits(problem.id, { prProofs: [id] });
  } catch (error) {
    // The proof waits with creditedAt null: the scheduler counts it.
    log.warn("credit recompute deferred", { problem: problem.id, error });
  }
  return { recorded: true, problem: problem.id };
}
