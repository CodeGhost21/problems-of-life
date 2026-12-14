import "server-only";
import type { AnyBulkWriteOperation } from "mongodb";
import {
  collections,
  type CreditKind,
  type FirstProof,
  type PrProofDoc,
  type ProblemKind,
  type SubmissionDoc,
} from "@/shared/server/db/collections";
import { withLeaseWaiting } from "@/shared/server/db/coordination";
import { log } from "@/shared/server/log";
import { catalogProblem } from "./catalog";

// Credit (docs/answer-protocol.md 5.3) is per problem: a re-pinned statement never reopens a solved
// problem. It is a pure function of the problem's proved answers, from pol and from merged pull
// requests, in the order they arrived. Every write that changes an answer's status also marks it
// (`creditDirtyAt`), and a reported pull request proof waits with `creditedAt: null`, so a recompute
// that fails is finished by the scheduler: nothing is lost if a request dies half-way.

export interface ProofEntry {
  source: "pol" | "pr";
  id: string;
  /** When it arrived, in ms: the pol receipt time, or when GitHub received the pull request's commit. */
  at: number;
  seq: number | null;
  pr: number | null;
  githubId: number;
  handle: string;
  certFingerprint: string | null;
}

export interface CreditOutcome {
  /** Credit for each proved pol answer, by id. Pull request proofs get theirs on GitHub. */
  credits: Map<string, CreditKind>;
  firstProof: ProofEntry | null;
  provedCount: number;
}

/**
 * Pol answers keep their receipt order; a pull request proof goes before every pol answer that arrived
 * after it. The first proof wins; a later answer with the same certificate is a copy.
 */
export function orderProofs(proofs: ProofEntry[]): ProofEntry[] {
  const pol = proofs.filter((p) => p.source === "pol").sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0));
  const prs = proofs.filter((p) => p.source === "pr").sort((a, b) => a.at - b.at || (a.pr ?? 0) - (b.pr ?? 0));
  const ordered: ProofEntry[] = [];
  let i = 0;
  let j = 0;
  while (i < pol.length || j < prs.length) {
    if (j < prs.length && (i >= pol.length || prs[j].at <= pol[i].at)) ordered.push(prs[j++]);
    else ordered.push(pol[i++]);
  }
  return ordered;
}

export function computeCredits(kind: ProblemKind, proofs: ProofEntry[]): CreditOutcome {
  const credits = new Map<string, CreditKind>();
  if (kind === "pipeline-test") {
    for (const p of proofs) if (p.source === "pol") credits.set(p.id, "pipeline_test");
    return { credits, firstProof: null, provedCount: proofs.length };
  }
  const seen = new Set<string>();
  let firstProof: ProofEntry | null = null;
  let provedCount = 0;
  for (const p of orderProofs(proofs)) {
    const fp = p.certFingerprint;
    if (fp && seen.has(fp)) {
      if (p.source === "pol") credits.set(p.id, "duplicate_proof");
      continue;
    }
    if (fp) seen.add(fp);
    provedCount += 1;
    if (!firstProof) firstProof = p;
    if (p.source === "pol") credits.set(p.id, firstProof === p ? "first_proof" : "also_proved");
  }
  return { credits, firstProof, provedCount };
}

const polEntry = (d: Pick<SubmissionDoc, "_id" | "seq" | "receivedAt" | "githubId" | "handle" | "verdict">): ProofEntry => ({
  source: "pol",
  id: d._id,
  at: d.receivedAt.getTime(),
  seq: d.seq,
  pr: null,
  githubId: d.githubId,
  handle: d.handle,
  certFingerprint: d.verdict?.certFingerprint ?? null,
});

const prEntry = (d: PrProofDoc): ProofEntry => ({
  source: "pr",
  id: d._id,
  at: d.at.getTime(),
  seq: null,
  pr: d.pr,
  githubId: d.githubId,
  handle: d.handle,
  certFingerprint: d.certFingerprint,
});

const toFirstProof = (p: ProofEntry): FirstProof => ({
  source: p.source,
  id: p.id,
  seq: p.seq,
  pr: p.pr,
  githubId: p.githubId,
  handle: p.handle,
  at: new Date(p.at),
});

// App servers' clocks may differ by a little: a mark is cleared only if it is clearly older than the
// recompute that saw it. A mark it did not see stays and costs one more recompute.
const CLOCK_MARGIN_MS = 5_000;

/**
 * Marks the caller wrote before calling, so this recompute certainly read them: cleared exactly (the
 * same answers with the same mark), whatever the clocks say. A newer mark on them stays.
 */
export interface Seen {
  answers?: { ids: string[]; at: Date };
  prProofs?: string[];
}

/** Recomputes credit for one problem and stores what changed. Throws 503 "busy" if the lease stays taken. */
export async function recomputeCredits(problem: string, seen: Seen = {}): Promise<void> {
  const started = Date.now();
  await withLeaseWaiting(`credits:${problem}`, 60_000, 20_000, async () => {
    const { submissions, problemState, prProofs } = await collections();
    const [proved, prs, sample] = await Promise.all([
      submissions
        .find(
          { problem, status: "proved" },
          { projection: { _id: 1, seq: 1, receivedAt: 1, githubId: 1, handle: 1, kind: 1, "verdict.certFingerprint": 1, credit: 1 } },
        )
        .toArray(),
      prProofs.find({ problem }).toArray(),
      submissions.findOne({ problem }, { projection: { kind: 1 } }),
    ]);
    const kind: ProblemKind = catalogProblem(problem)?.kind ?? sample?.kind ?? "problem";
    const outcome = computeCredits(kind, [...proved.map(polEntry), ...prs.map(prEntry)]);

    // The first proof is provisional while an answer that arrived before it still waits for its verdict.
    const first = outcome.firstProof;
    let provisional = false;
    if (first) {
      const earlier = first.source === "pol" ? { seq: { $lt: first.seq ?? 0 } } : { receivedAt: { $lt: new Date(first.at) } };
      provisional = (await submissions.countDocuments({ problem, status: { $in: ["pending", "claimed"] }, ...earlier }, { limit: 1 })) > 0;
    }

    const now = new Date();
    const updates: AnyBulkWriteOperation<SubmissionDoc>[] = [];
    for (const doc of proved) {
      const next = outcome.credits.get(doc._id) ?? "none";
      const nextProvisional = next === "first_proof" && provisional;
      if (doc.credit?.kind !== next || doc.credit?.provisional !== nextProvisional) {
        updates.push({
          updateOne: { filter: { _id: doc._id, status: "proved" }, update: { $set: { credit: { kind: next, provisional: nextProvisional, updatedAt: now } } } },
        });
      }
    }
    if (updates.length) await submissions.bulkWrite(updates, { ordered: false });
    await problemState.updateOne(
      { _id: problem },
      {
        $set: {
          problem,
          kind,
          firstProof: first ? toFirstProof(first) : null,
          provisional: first ? provisional : false,
          provedCount: outcome.provedCount,
          updatedAt: now,
        },
      },
      { upsert: true },
    );
    const seenBefore = new Date(started - CLOCK_MARGIN_MS);
    const ownMarks = seen.answers?.ids.length ? [{ _id: { $in: seen.answers.ids }, creditDirtyAt: seen.answers.at }] : [];
    const ownProofs = seen.prProofs?.length ? [{ _id: { $in: seen.prProofs } }] : [];
    await Promise.all([
      prProofs.updateMany({ problem, creditedAt: null, $or: [{ reportedAt: { $lte: seenBefore } }, ...ownProofs] }, { $set: { creditedAt: now } }),
      submissions.updateMany({ problem, $or: [{ creditDirtyAt: { $lte: seenBefore } }, ...ownMarks] }, { $set: { creditDirtyAt: null } }),
    ]);
  });
}

/** Finishes recomputes that did not happen where they should have (a request that died, a busy lease). */
export async function creditTick(): Promise<number> {
  const { submissions, prProofs } = await collections();
  const before = new Date(Date.now() - 30_000);
  const [marked, reported] = await Promise.all([
    submissions.distinct("problem", { creditDirtyAt: { $lt: before } }),
    prProofs.distinct("problem", { creditedAt: null, reportedAt: { $lt: before } }),
  ]);
  const problems = [...new Set([...marked, ...reported])].slice(0, 50);
  let done = 0;
  for (const problem of problems) {
    try {
      await recomputeCredits(problem);
      done++;
    } catch (error) {
      log.warn("credit recompute failed; will retry", { problem, error });
    }
  }
  if (done) log.info("credit recomputed by the scheduler", { problems: done });
  return done;
}

/** True once a problem has a first proof that no earlier answer can take away. */
export async function problemSolved(problem: string): Promise<boolean> {
  const { problemState } = await collections();
  const state = await problemState.findOne({ _id: problem }, { projection: { firstProof: 1, provisional: 1, kind: 1 } });
  return Boolean(state?.kind === "problem" && state.firstProof && !state.provisional);
}
