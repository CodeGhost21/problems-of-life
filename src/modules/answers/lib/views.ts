import "server-only";
import { collections, type ProblemStateDoc, type SubmissionDoc } from "@/shared/server/db/collections";
import { checkReadToken } from "@/shared/server/crypto/receipts";
import { ApiError } from "@/shared/server/http";
import { log } from "@/shared/server/log";
import type { AnswerRow, LeaderboardRow, ProblemAnswers, ProblemView, SubmissionStatusView } from "../types";
import { catalog, catalogProblem, litmas, type CatalogProblem } from "./catalog";

// Read-only views for the API and the site. Public views never include logs, nonces, signatures, file
// contents, or text derived from an answer (the checker's reason, what it proved instead): those need
// the read token from the receipt. Views polled by every open page are cached briefly, one query at a
// time per key, and the leaderboard is computed by the scheduler, never by a page view.

const ID = /^[0-9a-f]{32}$/;

function statusView(doc: SubmissionDoc, owner: boolean): SubmissionStatusView {
  return {
    id: doc._id,
    seq: doc.seq,
    handle: doc.handle,
    problem: doc.problem,
    status: doc.status,
    receivedAt: doc.receivedAt.toISOString(),
    judgedAt: doc.verdict?.judgedAt.toISOString() ?? null,
    verdict: doc.verdict
      ? { result: doc.verdict.result, reason: owner ? doc.verdict.reason : null, provedInstead: owner ? doc.verdict.provedInstead : null }
      : null,
    credit: doc.credit ? { kind: doc.credit.kind, provisional: doc.credit.provisional } : null,
    file: { name: doc.file.name, size: doc.file.size, sha256: doc.file.sha256 },
  };
}

/** One answer's status. With the receipt's read token it also says why, in the checker's words. */
export async function submissionStatus(id: string, token: string | null = null): Promise<SubmissionStatusView> {
  if (!ID.test(id)) throw new ApiError(404, "not_found", "There is no such submission.");
  const { submissions } = await collections();
  const doc = await submissions.findOne({ _id: id });
  if (!doc) throw new ApiError(404, "not_found", "There is no such submission.");
  return statusView(doc, Boolean(token && checkReadToken(id, token)));
}

/** The private part of a verdict: the end of the run's log. Only with the read token from the receipt. */
export async function submissionLog(id: string, token: string | null): Promise<{ id: string; log: string | null; reason: string | null }> {
  if (!ID.test(id) || !token || !checkReadToken(id, token)) throw new ApiError(403, "forbidden", "This needs the read token from your receipt.");
  const { submissions } = await collections();
  const doc = await submissions.findOne({ _id: id }, { projection: { verdict: 1 } });
  if (!doc) throw new ApiError(404, "not_found", "There is no such submission.");
  return { id, log: doc.verdict?.logTail ?? null, reason: doc.verdict?.reason ?? null };
}

const resets: (() => void)[] = [];

/** Caches a view for `ms`; callers that arrive while it loads share the same query. */
function cached<T>(ms: number, max = 2_000) {
  const entries = new Map<string, { at: number; value: Promise<T> }>();
  resets.push(() => entries.clear());
  return (key: string, load: () => Promise<T>): Promise<T> => {
    const hit = entries.get(key);
    if (hit && Date.now() - hit.at < ms) return hit.value;
    if (entries.size >= max) entries.clear();
    const value = load();
    entries.set(key, { at: Date.now(), value });
    value.catch(() => entries.delete(key));
    return value;
  };
}

const answersCache = cached<ProblemAnswers>(10_000);
const stateCache = cached<ProblemStateDoc | null>(10_000);

const firstProofOf = (state: ProblemStateDoc | null) =>
  state?.firstProof ? { seq: state.firstProof.seq, pr: state.firstProof.pr, handle: state.firstProof.handle } : null;

function stateWord(problem: CatalogProblem, state: ProblemStateDoc | null): ProblemAnswers["state"] {
  if (problem.kind === "pipeline-test" || !state?.firstProof) return problem.openInRepo ? "open" : "proved";
  return state.provisional ? "proving" : "proved";
}

const isSolved = (problem: CatalogProblem, state: ProblemStateDoc | null) =>
  problem.kind === "problem" && (!problem.openInRepo || Boolean(state?.firstProof && !state.provisional));

export async function problemAnswers(problemId: string, limit = 50): Promise<ProblemAnswers> {
  const problem = catalogProblem(problemId);
  if (!problem) throw new ApiError(404, "unknown_problem", `There is no problem "${problemId}".`);
  const size = Math.min(Math.max(Math.trunc(limit) || 50, 1), 200);
  return answersCache(`${problem.id}:${size}`, async () => {
    const { submissions, problemState } = await collections();
    // Both counts are read from the by_problem_status index alone, however many answers there are.
    const [docs, sent, waiting, state] = await Promise.all([
      submissions
        .find({ problem: problem.id }, { sort: { seq: -1 }, limit: size, projection: { seq: 1, handle: 1, receivedAt: 1, status: 1, credit: 1 } })
        .toArray(),
      submissions.countDocuments({ problem: problem.id }),
      submissions.countDocuments({ problem: problem.id, status: { $in: ["pending", "claimed"] } }),
      problemState.findOne({ _id: problem.id }),
    ]);
    const answers: AnswerRow[] = docs.map((d) => ({
      seq: d.seq,
      handle: d.handle,
      receivedAt: d.receivedAt.toISOString(),
      status: d.status,
      credit: d.credit?.kind ?? null,
      provisional: d.credit?.provisional ?? false,
    }));
    return {
      problem: problem.id,
      state: stateWord(problem, state),
      firstProof: firstProofOf(state),
      counts: { sent, waiting, proved: state?.provedCount ?? 0 },
      answers,
    };
  });
}

function viewOf(problem: CatalogProblem, state: ProblemStateDoc | null): ProblemView {
  return {
    id: problem.id,
    title: problem.title,
    kind: problem.kind,
    theorem: problem.theorem,
    statement: problem.statement,
    statementSha256: problem.statementSha256,
    open: !isSolved(problem, state),
    litmas: litmas(),
    limits: { cpuSeconds: problem.limits.cpuSeconds, wallSeconds: problem.limits.wallSeconds, memoryMb: problem.limits.memoryMb },
  };
}

export async function problemView(problemId: string): Promise<ProblemView> {
  const problem = catalogProblem(problemId);
  if (!problem) throw new ApiError(404, "unknown_problem", `There is no problem "${problemId}".`);
  const state = await stateCache(problem.id, async () => (await collections()).problemState.findOne({ _id: problem.id }));
  return viewOf(problem, state);
}

export async function problemList(): Promise<ProblemView[]> {
  const problems = [...catalog().values()].sort((a, b) => a.id.localeCompare(b.id));
  const { problemState } = await collections();
  const states = new Map((await problemState.find({ _id: { $in: problems.map((p) => p.id) } }).toArray()).map((s) => [s._id, s]));
  return problems.map((p) => viewOf(p, states.get(p.id) ?? null));
}

// ---------------------------------------------------------------- leaderboard

const BOARD = "leaderboard";
const BOARD_ROWS = 500;

/**
 * Who proved what, from pol answers and merged pull requests, keyed by GitHub account id (handles can
 * change hands). Only real problems count. Run by the scheduler about once a minute.
 */
export async function computeLeaderboard(): Promise<LeaderboardRow[]> {
  const { submissions, problemState, prProofs, users, runtime } = await collections();
  const [firsts, polProofs, prProofsByUser] = await Promise.all([
    problemState
      .aggregate<{ _id: number; n: number }>([
        { $match: { kind: "problem", provisional: false, firstProof: { $ne: null } } },
        { $group: { _id: "$firstProof.githubId", n: { $sum: 1 } } },
      ])
      .toArray(),
    submissions
      .aggregate<{ _id: number; n: number; firstAt: Date; handle: string }>([
        { $match: { status: "proved", kind: "problem", "credit.kind": { $in: ["first_proof", "also_proved"] } } },
        { $sort: { seq: 1 } },
        { $group: { _id: "$githubId", n: { $sum: 1 }, firstAt: { $min: "$receivedAt" }, handle: { $last: "$handle" } } },
      ])
      .toArray(),
    prProofs
      .aggregate<{ _id: number; n: number; firstAt: Date; handle: string }>([
        { $sort: { at: 1 } },
        { $group: { _id: "$githubId", n: { $sum: 1 }, firstAt: { $min: "$at" }, handle: { $last: "$handle" } } },
      ])
      .toArray(),
  ]);
  const ids = [...new Set([...firsts, ...polProofs, ...prProofsByUser].map((r) => r._id))];
  const [sent, accounts] = ids.length
    ? await Promise.all([
        submissions
          .aggregate<{ _id: number; n: number }>([{ $match: { githubId: { $in: ids }, kind: "problem" } }, { $group: { _id: "$githubId", n: { $sum: 1 } } }])
          .toArray(),
        users.find({ _id: { $in: ids } }, { projection: { handle: 1, handleLower: 1 } }).toArray(),
      ])
    : [[], []];
  const by = <T extends { _id: number }>(rows: T[]) => new Map(rows.map((r) => [r._id, r]));
  const firstBy = by(firsts);
  const polBy = by(polProofs);
  const prBy = by(prProofsByUser);
  const sentBy = by(sent);
  const accountBy = by(accounts);
  const rows = ids.map((githubId) => {
    const pol = polBy.get(githubId);
    const pr = prBy.get(githubId);
    const account = accountBy.get(githubId);
    const proved = (pol?.n ?? 0) + (pr?.n ?? 0);
    const firstAt = Math.min(pol?.firstAt.getTime() ?? Infinity, pr?.firstAt.getTime() ?? Infinity);
    return {
      githubId,
      handle: account?.handle ?? pol?.handle ?? pr?.handle ?? String(githubId),
      renamed: account ? account.handleLower === null : false,
      firstProofs: firstBy.get(githubId)?.n ?? 0,
      proved,
      sent: Math.max((sentBy.get(githubId)?.n ?? 0) + (pr?.n ?? 0), proved),
      firstAt,
    };
  });
  rows.sort((a, b) => b.firstProofs - a.firstProofs || b.proved - a.proved || a.firstAt - b.firstAt || a.githubId - b.githubId);
  const board: LeaderboardRow[] = rows.slice(0, BOARD_ROWS).map((row, i) => ({
    rank: i + 1,
    githubId: row.githubId,
    handle: row.handle,
    renamed: row.renamed,
    firstProofs: row.firstProofs,
    proved: row.proved,
    sent: row.sent,
  }));
  await runtime.updateOne({ _id: BOARD }, { $set: { value: board, updatedAt: new Date() } }, { upsert: true });
  return board;
}

const boardCache = cached<LeaderboardRow[]>(15_000, 4);

/** The leaderboard as the scheduler last computed it (computed here only if it never has). */
export async function leaderboard(limit = 100): Promise<LeaderboardRow[]> {
  const rows = await boardCache(BOARD, async () => {
    const { runtime } = await collections();
    const doc = await runtime.findOne({ _id: BOARD });
    if (Array.isArray(doc?.value)) return doc.value as LeaderboardRow[];
    log.info("leaderboard not computed yet; computing it now");
    return computeLeaderboard();
  });
  return rows.slice(0, Math.min(Math.max(limit, 1), BOARD_ROWS));
}

export function resetViewsForTests(): void {
  for (const reset of resets) reset();
}
