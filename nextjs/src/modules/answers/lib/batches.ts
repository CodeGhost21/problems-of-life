import "server-only";
import { randomUUID } from "node:crypto";
import type { Filter } from "mongodb";
import { z } from "zod";
import type { WorkflowIdentity } from "@/shared/server/auth/oidc";
import { collections, type BatchDoc, type SubmissionDoc } from "@/shared/server/db/collections";
import { env } from "@/shared/server/env";
import { appConfigured, cancelRun, dispatchVerify, getRun } from "@/shared/server/github/api";
import { ApiError } from "@/shared/server/http";
import { log } from "@/shared/server/log";
import { keys, presignGet, presignPost } from "@/shared/server/storage/s3";
import { catalogProblem, totumSpec } from "./catalog";
import { recomputeCredits, type Seen } from "./credits";
import { refundCpu } from "./quotas";

// Checking answers in batches (docs/answer-protocol.md section 4). The dispatcher starts runs; a run
// claims a batch exactly once (bound to its run id); its judge job sends verdicts; the reaper takes back
// answers from runs that died or ran over, and retries them: twice in batches, once alone, then gives up.
// A check that never started (the sandbox failed its self-test) does not count as a try, and a batch that
// fails as a whole pauses the dispatcher for a while, so an outage cannot use up every answer's tries.

const MAX_ATTEMPTS = 3; // checks that ran, or may have run
const MAX_SKIPS = 5; // checks that never started
const PER_USER = 5; // answers of one account in one batch, and being checked at once
const SETUP_MS = 10 * 60_000; // runner start, totum install, image pull
const JUDGE_MS = 10 * 60_000;
const CLAIM_GRACE_MS = 15 * 60_000; // a claim the server did not finish is taken back after this
const HARD_EXTRA_MS = 60 * 60_000;
const RECHECK_MS = 5 * 60_000; // an overdue but live run is looked at again after this
const MAX_PAUSE_MINUTES = 30;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const checkerOf = (spec: string) => spec.split("@").pop()?.slice(0, 12) ?? null;

// ---------------------------------------------------------------- choosing answers (pure)

export interface Candidate {
  id: string;
  githubId: number;
  seq: number;
  isolate: boolean;
  cpuSeconds: number;
}

export interface PickOptions {
  size: number;
  /** Summed CPU limits one batch may hold: parallel slots × per-slot budget. */
  cpuBudget: number;
  perUser: number;
  /** Accounts that already have this many answers being checked. */
  busy: Set<number>;
}

/**
 * Which answers go in the next batch. An answer marked `isolate` runs alone. Otherwise accounts take
 * turns (one answer each, oldest first) so one busy account cannot fill every batch.
 */
export function pickBatch(candidates: Candidate[], options: PickOptions): Candidate[] {
  const isolated = candidates.filter((c) => c.isolate).sort((a, b) => a.seq - b.seq);
  if (isolated.length) return [isolated[0]];
  const byUser = new Map<number, Candidate[]>();
  for (const c of [...candidates].sort((a, b) => a.seq - b.seq)) {
    if (options.busy.has(c.githubId)) continue;
    const list = byUser.get(c.githubId) ?? [];
    list.push(c);
    byUser.set(c.githubId, list);
  }
  const picked: Candidate[] = [];
  let cpu = 0;
  for (let round = 0; round < options.perUser && picked.length < options.size; round++) {
    // Accounts in order of their oldest waiting answer.
    const order = [...byUser.entries()].sort((a, b) => a[1][0].seq - b[1][0].seq);
    let took = false;
    for (const [, list] of order) {
      const next = list[round];
      if (!next) continue;
      if (picked.length >= options.size) break;
      if (picked.length > 0 && cpu + next.cpuSeconds > options.cpuBudget) continue;
      picked.push(next);
      cpu += next.cpuSeconds;
      took = true;
    }
    if (!took) break;
  }
  return picked;
}

export interface QueueGroup {
  githubId: number;
  waiting: number;
  isolated: number;
  oldest: number;
}

/**
 * How many runs to start now. Counts only answers a claim could take: an account with PER_USER answers
 * being checked is skipped, and one account adds at most PER_USER, so busy accounts never start empty runs.
 */
export function runsWanted(
  groups: QueueGroup[],
  busy: Set<number>,
  now: number,
  options: { batchSize: number; waitMs: number; maxInFlight: number; dispatched: number; claimed: number },
): number {
  let isolated = 0;
  let pickable = 0;
  let oldest = Infinity;
  for (const g of groups) {
    isolated += g.isolated;
    const plain = g.waiting - g.isolated;
    if (busy.has(g.githubId) || plain <= 0) continue;
    pickable += Math.min(plain, PER_USER);
    oldest = Math.min(oldest, g.oldest);
  }
  const ready = pickable >= options.batchSize || (pickable > 0 && now - oldest >= options.waitMs) || isolated > 0;
  if (!ready) return 0;
  const wanted = isolated + Math.ceil(pickable / options.batchSize);
  return Math.max(0, Math.min(wanted - options.dispatched, options.maxInFlight - options.dispatched - options.claimed));
}

// ---------------------------------------------------------------- pausing after failures

const DISPATCH = "dispatch";

/** A batch failed as a whole (no answer could start, or no verdict came back): wait before the next. */
async function noteBatchFailure(why: string): Promise<void> {
  const { runtime } = await collections();
  const doc = await runtime.findOneAndUpdate(
    { _id: DISPATCH },
    { $inc: { failures: 1 }, $set: { lastFailure: why, updatedAt: new Date() } },
    { upsert: true, returnDocument: "after" },
  );
  const failures = doc?.failures ?? 1;
  const minutes = Math.min(MAX_PAUSE_MINUTES, 2 ** (failures - 1));
  await runtime.updateOne({ _id: DISPATCH }, { $set: { pausedUntil: new Date(Date.now() + minutes * 60_000) } });
  const fields = { why, failures, pausedMinutes: minutes };
  if (failures >= 3) log.error("checks paused: batches keep failing", fields);
  else log.warn("checks paused after a failed batch", fields);
}

async function noteBatchSuccess(): Promise<void> {
  const { runtime } = await collections();
  await runtime.updateOne({ _id: DISPATCH, failures: { $gt: 0 } }, { $set: { failures: 0, pausedUntil: null, updatedAt: new Date() } });
}

// ---------------------------------------------------------------- dispatching

export async function dispatchTick(): Promise<number> {
  const e = env();
  if (e.CHECK_BACKEND === "off") return 0;
  const { submissions, batches, runtime } = await collections();
  const now = new Date();
  const pause = await runtime.findOne({ _id: DISPATCH }, { projection: { pausedUntil: 1 } });
  if (pause?.pausedUntil && pause.pausedUntil > now) return 0;

  const [groups, beingChecked, dispatched, claimed] = await Promise.all([
    submissions
      .aggregate<{ _id: number; waiting: number; isolated: number; oldest: Date }>([
        { $match: { status: "pending" } },
        { $sort: { status: 1, isolate: -1, seq: 1 } },
        { $limit: 5_000 },
        { $group: { _id: "$githubId", waiting: { $sum: 1 }, isolated: { $sum: { $cond: ["$isolate", 1, 0] } }, oldest: { $min: "$queuedAt" } } },
      ])
      .toArray(),
    submissions.aggregate<{ _id: number; n: number }>([{ $match: { status: "claimed" } }, { $group: { _id: "$githubId", n: { $sum: 1 } } }]).toArray(),
    batches.countDocuments({ state: "dispatched" }),
    batches.countDocuments({ state: "claimed" }),
  ]);
  if (!groups.length) return 0;
  const busy = new Set(beingChecked.filter((b) => b.n >= PER_USER).map((b) => b._id));
  const count = runsWanted(
    groups.map((g) => ({ githubId: g._id, waiting: g.waiting, isolated: g.isolated, oldest: g.oldest.getTime() })),
    busy,
    now.getTime(),
    { batchSize: e.BATCH_SIZE, waitMs: e.BATCH_WAIT_SECONDS * 1000, maxInFlight: e.MAX_BATCHES_IN_FLIGHT, dispatched, claimed },
  );
  let started = 0;
  for (let i = 0; i < count; i++) {
    const pool = e.CHECK_BACKEND === "local" ? "local" : "github";
    const batch: BatchDoc = {
      _id: randomUUID(),
      pool,
      state: "dispatched",
      isolated: false,
      createdAt: now,
      // GitHub may queue a run for a while; one that has not claimed by then is given up on.
      dispatchExpiresAt: new Date(now.getTime() + (pool === "github" ? 30 : 60) * 60_000),
      runId: null,
      runAttempt: null,
      claimedAt: null,
      answerIds: [],
      deadline: null,
      hardDeadline: null,
      nextCheckAt: null,
      litmas: null,
      statements: null,
      verdicts: 0,
      doneAt: null,
      fencedAt: null,
      note: null,
    };
    await batches.insertOne(batch);
    if (pool === "github") {
      try {
        await dispatchVerify(batch._id);
      } catch (error) {
        // If a run was started after all, it finds its batch closed and stops.
        await batches.updateOne({ _id: batch._id, state: "dispatched" }, { $set: { state: "expired", doneAt: new Date(), note: "dispatch failed" } });
        log.error("dispatch failed", { batch: batch._id, error });
        await noteBatchFailure("workflow_dispatch failed");
        break;
      }
    }
    started++;
  }
  if (started) log.info("batches dispatched", { started });
  return started;
}

// ---------------------------------------------------------------- claiming

export interface ClaimAnswer {
  id: string;
  attempt: number;
  problem: string;
  file: { url: string; sha256: string; size: number };
  limits: SubmissionDoc["limits"];
  uploads: Record<"proofs" | "log" | "meta", { url: string; fields: Record<string, string> }>;
}

export interface ClaimResponse {
  batchId: string | null;
  deadline: string | null;
  parallel: number;
  /** The totum spec. The field keeps totum's old name, litmas: runners read it. */
  litmas: string;
  answers: ClaimAnswer[];
}

/** Production runs must be the run our App started for this batch: same title, event, file, branch, attempt. */
async function checkRun(identity: WorkflowIdentity, batchId: string): Promise<void> {
  if (identity.dev) return;
  if (!appConfigured()) throw new ApiError(503, "not_configured", "The GitHub App is not configured on the server.");
  const run = await getRun(identity.runId);
  const problems: string[] = [];
  if (!run) problems.push("no such run");
  else {
    if (run.displayTitle !== `Verify batch ${batchId}`) problems.push("title");
    if (run.event !== "workflow_dispatch") problems.push("event");
    if (run.path.split("@")[0] !== ".github/workflows/verify.yml") problems.push("workflow");
    if (run.headBranch !== "main") problems.push("branch");
    if (run.runAttempt !== identity.runAttempt) problems.push("attempt");
    // Required in production (env.ts): only runs our App started may claim.
    const bot = env().GITHUB_APP_BOT_LOGIN;
    if (bot && run.triggeringActor !== bot) problems.push("started by");
  }
  if (problems.length) throw new ApiError(403, "wrong_run", `This run may not claim batch ${batchId} (${problems.join(", ")}).`);
}

function secondsUntil(date: Date | null, fallback: number, max: number): number {
  const s = date ? Math.floor((date.getTime() - Date.now()) / 1000) : fallback;
  return Math.max(300, Math.min(s, max));
}

async function claimView(batch: BatchDoc, answers: SubmissionDoc[]): Promise<ClaimResponse> {
  const linkSeconds = secondsUntil(batch.hardDeadline, 3 * 3600, 6 * 3600);
  return {
    batchId: batch._id,
    deadline: batch.deadline?.toISOString() ?? null,
    parallel: env().RUNNER_PARALLEL,
    litmas: batch.litmas ?? totumSpec(),
    answers: await Promise.all(
      answers.map(async (a) => ({
        id: a._id,
        attempt: a.attempts,
        problem: a.problem,
        file: { url: await presignGet(a.file.key, linkSeconds), sha256: a.file.sha256, size: a.file.size },
        limits: a.limits,
        uploads: {
          proofs: await presignPost(keys.result(a._id, a.attempts, "proofs.json"), a.limits.proofsBytes, linkSeconds),
          log: await presignPost(keys.result(a._id, a.attempts, "run.log"), a.limits.logBytes, linkSeconds),
          meta: await presignPost(keys.result(a._id, a.attempts, "meta.json"), 65_536, linkSeconds),
        },
      })),
    ),
  };
}

const empty = (batch: BatchDoc | null): ClaimResponse => ({
  batchId: batch?._id ?? null,
  deadline: null,
  parallel: env().RUNNER_PARALLEL,
  litmas: batch?.litmas ?? totumSpec(),
  answers: [],
});

export async function claimBatch(identity: WorkflowIdentity, requested: string): Promise<ClaimResponse> {
  const { batches } = await collections();
  let batch: BatchDoc | null;
  if (identity.dev && requested === "next") {
    batch = await batches.findOne({ state: "dispatched", pool: "local" }, { sort: { createdAt: 1 } });
    if (!batch) return empty(null);
  } else {
    if (!UUID.test(requested)) throw new ApiError(400, "bad_request", "batchId must be a UUID.");
    batch = await batches.findOne({ _id: requested });
    if (!batch) throw new ApiError(404, "unknown_batch", "There is no such batch.");
  }

  const ours = (b: BatchDoc) => b.runId === identity.runId && b.runAttempt === identity.runAttempt;
  if (batch.state === "claimed" || batch.state === "empty" || batch.state === "done") {
    if (!ours(batch)) throw new ApiError(409, "batch_unavailable", "This batch belongs to another run.");
    // A repeated claim by the same run (its first response was lost, or the server stopped half-way).
    return batch.state === "claimed" ? fill(batch) : empty(batch);
  }
  if (batch.state !== "dispatched") throw new ApiError(409, "batch_unavailable", "This batch is no longer open.");
  await checkRun(identity, batch._id);

  const now = new Date();
  const grace = new Date(now.getTime() + CLAIM_GRACE_MS);
  const bound = await batches.findOneAndUpdate(
    { _id: batch._id, state: "dispatched" },
    {
      // The deadline is set here, in the same write, so a batch is never claimed without one: if the server
      // stops before the answers are picked, the reaper takes the batch back after the grace period.
      $set: { state: "claimed", runId: identity.runId, runAttempt: identity.runAttempt, claimedAt: now, deadline: grace, hardDeadline: grace, litmas: totumSpec() },
    },
    { returnDocument: "after" },
  );
  if (!bound) return claimBatch(identity, batch._id); // someone else moved it: answer from its new state
  return fill(bound);
}

/** Picks the answers of a claimed batch, or finishes a claim that stopped half-way. Safe to repeat. */
async function fill(batch: BatchDoc): Promise<ClaimResponse> {
  const { submissions, batches, problemVersions } = await collections();
  const e = env();
  let answers = await submissions.find({ batchId: batch._id, status: "claimed" }).sort({ seq: 1 }).toArray();
  if (answers.length && batch.answerIds.length && batch.statements) return claimView(batch, answers);

  if (!answers.length && !batch.answerIds.length) {
    const candidates = await submissions
      .find({ status: "pending" }, { sort: { isolate: -1, seq: 1 }, limit: 500, projection: { _id: 1, githubId: 1, seq: 1, isolate: 1, "limits.cpuSeconds": 1 } })
      .toArray();
    const userIds = [...new Set(candidates.map((c) => c.githubId))];
    const busyCounts = userIds.length
      ? await submissions
          .aggregate<{ _id: number; n: number }>([
            { $match: { status: "claimed", githubId: { $in: userIds } } },
            { $group: { _id: "$githubId", n: { $sum: 1 } } },
          ])
          .toArray()
      : [];
    const picked = pickBatch(
      candidates.map((c) => ({ id: c._id, githubId: c.githubId, seq: c.seq, isolate: c.isolate, cpuSeconds: c.limits.cpuSeconds })),
      {
        size: e.BATCH_SIZE,
        cpuBudget: e.RUNNER_PARALLEL * e.BATCH_SLOT_CPU_SECONDS,
        perUser: PER_USER,
        busy: new Set(busyCounts.filter((b) => b.n >= PER_USER).map((b) => b._id)),
      },
    );
    if (picked.length) {
      await submissions.updateMany(
        { _id: { $in: picked.map((p) => p.id) }, status: "pending" },
        { $set: { status: "claimed", batchId: batch._id, claimedAt: new Date() }, $inc: { attempts: 1 } },
      );
    }
    answers = await submissions.find({ batchId: batch._id, status: "claimed" }).sort({ seq: 1 }).toArray();
  }

  // Each answer is checked against its problem's statement as it stands now, with the totum this server
  // pins: the pair always matches, even across a deploy that re-pinned statements.
  const statements: Record<string, string> = {};
  const unlisted: SubmissionDoc[] = [];
  for (const a of answers) {
    if (a.problem in statements) continue;
    const problem = catalogProblem(a.problem);
    if (!problem) continue;
    statements[a.problem] = problem.statementSha256;
    await problemVersions.updateOne(
      { _id: `${problem.id}:${problem.statementSha256}` },
      {
        $setOnInsert: {
          problem: problem.id,
          statementSha256: problem.statementSha256,
          theorem: problem.theorem,
          statement: problem.statement,
          kind: problem.kind,
          firstSeenAt: new Date(),
        },
      },
      { upsert: true },
    );
  }
  for (const a of answers) if (!(a.problem in statements)) unlisted.push(a);
  for (const a of unlisted) await giveUp(a, "This problem is no longer listed, so the answer cannot be checked.", { _id: a._id, batchId: batch._id, status: "claimed" });
  answers = answers.filter((a) => a.problem in statements);

  const now = new Date();
  if (!answers.length) {
    await batches.updateOne({ _id: batch._id, state: "claimed" }, { $set: { state: "empty", doneAt: now } });
    for (const problem of new Set(unlisted.map((a) => a.problem))) await recomputeQuietly(problem);
    return empty(batch);
  }
  const wall = answers.reduce((sum, a) => sum + a.limits.wallSeconds, 0);
  const deadline = new Date(now.getTime() + SETUP_MS + Math.ceil(wall / e.RUNNER_PARALLEL) * 1000 + JUDGE_MS);
  const hardDeadline = new Date(deadline.getTime() + HARD_EXTRA_MS);
  const isolated = answers.length === 1 && answers[0].isolate;
  const spec = batch.litmas ?? totumSpec();
  const answerIds = answers.map((a) => a._id);
  await batches.updateOne({ _id: batch._id }, { $set: { answerIds, deadline, hardDeadline, isolated, statements, litmas: spec } });
  log.info("batch claimed", { batch: batch._id, answers: answers.length, run: batch.runId });
  return claimView({ ...batch, answerIds, deadline, hardDeadline, isolated, statements, litmas: spec }, answers);
}

// ---------------------------------------------------------------- judging

async function ownBatch(identity: WorkflowIdentity, batchId: string): Promise<BatchDoc> {
  if (!UUID.test(batchId)) throw new ApiError(400, "bad_request", "batchId must be a UUID.");
  const { batches } = await collections();
  const batch = await batches.findOne({ _id: batchId });
  if (!batch) throw new ApiError(404, "unknown_batch", "There is no such batch.");
  if (!identity.dev && (batch.runId !== identity.runId || batch.runAttempt !== identity.runAttempt)) {
    throw new ApiError(403, "wrong_run", "This batch belongs to another run.");
  }
  return batch;
}

export interface JudgeInputs {
  batchId: string;
  /** The totum spec the runner was given: the judge installs exactly this. The field keeps totum's old name. */
  litmas: string;
  answers: {
    id: string;
    attempt: number;
    problem: string;
    kind: "problem" | "pipeline-test";
    theorem: string;
    statement: string;
    outputs: { proofs: string; log: string; meta: string };
  }[];
}

export async function judgeInputs(identity: WorkflowIdentity, batchId: string): Promise<JudgeInputs> {
  const batch = await ownBatch(identity, batchId);
  const spec = batch.litmas ?? totumSpec();
  if (batch.state !== "claimed") return { batchId, litmas: spec, answers: [] };
  const { submissions, problemVersions } = await collections();
  const answers = await submissions.find({ batchId, status: "claimed" }).sort({ seq: 1 }).toArray();
  const versionOf = (a: SubmissionDoc) => `${a.problem}:${batch.statements?.[a.problem] ?? a.statementSha256}`;
  const versions = new Map((await problemVersions.find({ _id: { $in: [...new Set(answers.map(versionOf))] } }).toArray()).map((v) => [v._id, v]));
  const out: JudgeInputs["answers"] = [];
  for (const a of answers) {
    const version = versions.get(versionOf(a));
    if (!version) {
      log.error("statement missing for an answer", { id: a._id, problem: a.problem });
      continue;
    }
    out.push({
      id: a._id,
      attempt: a.attempts,
      problem: a.problem,
      kind: version.kind,
      theorem: version.theorem,
      statement: version.statement,
      outputs: {
        proofs: await presignGet(keys.result(a._id, a.attempts, "proofs.json"), 3600),
        log: await presignGet(keys.result(a._id, a.attempts, "run.log"), 3600),
        meta: await presignGet(keys.result(a._id, a.attempts, "meta.json"), 3600),
      },
    });
  }
  return { batchId, litmas: spec, answers: out };
}

export const VERDICTS_MAX = 50;

const verdictSchema = z.object({
  verdicts: z
    .array(
      z.object({
        id: z.string().regex(/^[0-9a-f]{32}$/),
        attempt: z.number().int().min(1).max(MAX_ATTEMPTS),
        result: z.enum(["proved", "not_proved", "infra_error"]),
        reason: z.string().max(2_000),
        certFingerprint: z.string().regex(/^[0-9a-f]{64}$/).nullable().optional(),
        provedInstead: z.string().max(20_000).nullable().optional(),
        logTail: z.string().max(3_200).nullable().optional(),
        wallMs: z.number().int().min(0).max(86_400_000).nullable().optional(),
        /** false: the answer's own code never started (a setup failure). Such a try is not counted. */
        ran: z.boolean().optional(),
      }),
    )
    .max(VERDICTS_MAX),
});

/** Ends an answer with no verdict. `filter` guards against a newer state; returns false if it lost. */
async function giveUp(answer: SubmissionDoc, reason: string, filter: Filter<SubmissionDoc>): Promise<boolean> {
  const { submissions } = await collections();
  const now = new Date();
  const out = await submissions.updateOne(filter, {
    $set: {
      status: "error",
      verdict: {
        result: "error",
        reason,
        certFingerprint: null,
        provedInstead: null,
        logTail: null,
        wallMs: null,
        judgedAt: now,
        batchId: answer.batchId,
        attempt: answer.attempts,
        checker: null,
      },
      credit: { kind: "none", provisional: false, updatedAt: now },
      creditDirtyAt: now,
    },
  });
  if (!out.modifiedCount) return false;
  await refundCpu(answer.githubId, answer.quotaDay, answer.cpuReservedSeconds);
  log.warn("answer given up", { id: answer._id, reason });
  return true;
}

/**
 * Sends an answer back to the queue after a failed check. A check that ran counts as a try (three, the
 * last alone); one that never started does not, but five of those end it too.
 */
async function requeue(answer: SubmissionDoc, why: string, ran: boolean): Promise<"retried" | "gave_up" | "skipped"> {
  const { submissions } = await collections();
  const filter: Filter<SubmissionDoc> = { _id: answer._id, batchId: answer.batchId, status: "claimed", attempts: answer.attempts };
  const skips = answer.skips ?? 0;
  if (ran && answer.attempts >= MAX_ATTEMPTS) {
    const reason = "The check could not run after three tries, so this answer has no verdict. Send it again to put it back in the queue.";
    return (await giveUp(answer, reason, filter)) ? "gave_up" : "skipped";
  }
  if (!ran && skips + 1 >= MAX_SKIPS) {
    const reason = "The checker could not start after five tries, so this answer has no verdict. Send it again to put it back in the queue.";
    return (await giveUp(answer, reason, filter)) ? "gave_up" : "skipped";
  }
  const now = new Date();
  const back = { status: "pending" as const, batchId: null, claimedAt: null, queuedAt: now };
  const out = await submissions.updateOne(
    filter,
    ran ? { $set: { ...back, isolate: answer.attempts >= MAX_ATTEMPTS - 1 } } : { $set: back, $inc: { attempts: -1, skips: 1 } },
  );
  if (out.modifiedCount) log.info("answer sent back to the queue", { id: answer._id, ran, why: why.slice(0, 200) });
  return out.modifiedCount ? "retried" : "skipped";
}

async function recomputeQuietly(problem: string, seen: Seen = {}): Promise<void> {
  try {
    await recomputeCredits(problem, seen);
  } catch (error) {
    // The answers stay marked (creditDirtyAt): the scheduler finishes this.
    log.warn("credit recompute deferred", { problem, error });
  }
}

export async function applyVerdicts(identity: WorkflowIdentity, batchId: string, raw: unknown): Promise<{ applied: number; retried: number; ignored: number }> {
  const parsed = verdictSchema.safeParse(raw);
  if (!parsed.success) throw new ApiError(400, "bad_request", "The verdicts do not match docs/answer-protocol.md 4.4.");
  const batch = await ownBatch(identity, batchId);
  if (batch.state !== "claimed") return { applied: 0, retried: 0, ignored: parsed.data.verdicts.length };
  const { submissions, batches } = await collections();
  const checker = checkerOf(batch.litmas ?? totumSpec());
  let applied = 0;
  let retried = 0;
  let ignored = 0;
  let neverRan = 0;
  const touched = new Set<string>();
  const marked = new Map<string, string[]>(); // problem → answers this request marked with `now`
  const now = new Date();
  for (const v of parsed.data.verdicts) {
    const answer = await submissions.findOne({ _id: v.id, batchId, status: "claimed", attempts: v.attempt });
    if (!answer) {
      ignored++;
      continue;
    }
    if (v.result === "infra_error") {
      const ran = v.ran !== false;
      if (!ran) neverRan++;
      const outcome = await requeue(answer, v.reason, ran);
      if (outcome === "skipped") ignored++;
      else retried++;
      if (outcome === "gave_up") touched.add(answer.problem);
      continue;
    }
    const out = await submissions.updateOne(
      { _id: answer._id, batchId, status: "claimed", attempts: v.attempt },
      {
        $set: {
          status: v.result,
          verdict: {
            result: v.result,
            reason: v.reason,
            certFingerprint: v.result === "proved" ? (v.certFingerprint ?? null) : null,
            provedInstead: v.provedInstead ?? null,
            logTail: v.logTail ?? null,
            wallMs: v.wallMs ?? null,
            judgedAt: now,
            batchId,
            attempt: v.attempt,
            checker,
          },
          // A proved answer's credit is set by the recompute below; one that did not pass earns none.
          credit: v.result === "not_proved" ? { kind: "none", provisional: false, updatedAt: now } : null,
          creditDirtyAt: now,
        },
      },
    );
    if (!out.modifiedCount) {
      ignored++;
      continue;
    }
    applied++;
    touched.add(answer.problem);
    marked.set(answer.problem, [...(marked.get(answer.problem) ?? []), answer._id]);
    const used = v.wallMs ? Math.ceil(v.wallMs / 1000) : answer.cpuReservedSeconds;
    await refundCpu(answer.githubId, answer.quotaDay, Math.max(0, answer.cpuReservedSeconds - used));
  }
  if (applied) {
    await batches.updateOne({ _id: batchId }, { $inc: { verdicts: applied } });
    await noteBatchSuccess();
  } else if (neverRan > 0 && neverRan === parsed.data.verdicts.length && !batch.isolated) {
    await noteBatchFailure("no answer could start (the sandbox failed its self-test)");
  }
  for (const problem of touched) await recomputeQuietly(problem, { answers: { ids: marked.get(problem) ?? [], at: now } });
  if ((await submissions.countDocuments({ batchId, status: "claimed" })) === 0) {
    await batches.updateOne({ _id: batchId, state: "claimed" }, { $set: { state: "done", doneAt: now } });
  }
  log.info("verdicts applied", { batch: batchId, applied, retried, ignored });
  return { applied, retried, ignored };
}

// ---------------------------------------------------------------- reaping

export async function reaperTick(): Promise<{ expired: number; fenced: number }> {
  const { batches, submissions } = await collections();
  const now = new Date();
  const expired = await batches.updateMany({ state: "dispatched", dispatchExpiresAt: { $lt: now } }, { $set: { state: "expired", doneAt: now } });
  if (expired.modifiedCount) await noteBatchFailure(`${expired.modifiedCount} run(s) never claimed their batch`);

  let fenced = 0;
  const overdue = await batches
    .find({
      state: "claimed",
      $and: [
        // Claims from before deadlines were set at binding have none: give them the grace period.
        { $or: [{ deadline: { $lt: now } }, { deadline: null, claimedAt: { $lt: new Date(now.getTime() - CLAIM_GRACE_MS) } }] },
        { $or: [{ nextCheckAt: null }, { nextCheckAt: { $lt: now } }] },
      ],
    })
    .sort({ deadline: 1 })
    .limit(50)
    .toArray();
  for (const batch of overdue) {
    const recheckLater = () => batches.updateOne({ _id: batch._id }, { $set: { nextCheckAt: new Date(now.getTime() + RECHECK_MS) } });
    if (batch.pool === "github" && batch.runId && batch.runId !== "dev" && appConfigured()) {
      try {
        const run = await getRun(batch.runId);
        const running = run && run.status !== "completed";
        if (running && batch.hardDeadline && now < batch.hardDeadline) {
          await recheckLater(); // slow but alive: look again in a few minutes
          continue;
        }
        if (running) await cancelRun(batch.runId);
      } catch (error) {
        log.warn("run status unknown; waiting", { batch: batch._id, error });
        if (batch.hardDeadline && now < batch.hardDeadline) {
          await recheckLater();
          continue;
        }
      }
    }
    const fence = await batches.findOneAndUpdate({ _id: batch._id, state: "claimed" }, { $set: { state: "fenced", fencedAt: now, note: "overdue" } });
    if (!fence) continue;
    fenced++;
    const stuck = await submissions.find({ batchId: batch._id, status: "claimed" }).toArray();
    const touched = new Set<string>();
    for (const answer of stuck) if ((await requeue(answer, "batch overdue", true)) === "gave_up") touched.add(answer.problem);
    for (const problem of touched) await recomputeQuietly(problem);
    if (!(batch.verdicts ?? 0) && stuck.length && !batch.isolated) await noteBatchFailure("a run sent no verdicts before its deadline");
    log.warn("batch fenced", { batch: batch._id, answers: stuck.length });
  }
  return { expired: expired.modifiedCount, fenced };
}
