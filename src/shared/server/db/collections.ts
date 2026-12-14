import "server-only";
import type { Collection, Db, Document } from "mongodb";
import { db } from "./client";

// Every MongoDB collection the backend uses, with its document shape. ensureSchema() (setup.ts) creates
// them with validators and indexes; the shapes here and the validators there change together.

export interface Limits {
  cpuSeconds: number;
  wallSeconds: number;
  memoryMb: number;
  proofsBytes: number;
  logBytes: number;
}

export type SubmissionStatus = "pending" | "claimed" | "proved" | "not_proved" | "error";
export type VerdictResult = "proved" | "not_proved" | "error";
export type CreditKind = "first_proof" | "also_proved" | "duplicate_proof" | "pipeline_test" | "none";
export type ProblemKind = "problem" | "pipeline-test";

export interface Receipt {
  v: 1;
  seq: number;
  id: string;
  handle: string;
  githubId: number;
  problem: string;
  statementSha256: string;
  file: { name: string; size: number; sha256: string };
  receivedAt: string;
  sigDigest: string;
}

export interface ReceiptSignature {
  alg: "Ed25519";
  keyId: string;
  sig: string;
}

export interface UserDoc {
  _id: number; // GitHub user id: handles can be renamed, ids cannot
  handle: string;
  handleLower: string | null; // null once GitHub gives the handle to another account
  githubCreatedAt: Date;
  keys: string[]; // "type base64" from github.com/<handle>.keys
  keysFetchedAt: Date;
  idCheckedAt: Date;
  firstSeenAt: Date;
  blocked: boolean;
}

export interface Verdict {
  result: VerdictResult;
  reason: string;
  certFingerprint: string | null;
  provedInstead: string | null;
  logTail: string | null; // private: only the owner reads it, with the read token
  wallMs: number | null;
  judgedAt: Date;
  batchId: string | null;
  attempt: number;
  /** The litmas commit (first 12 hex) the answer was run and judged with; null when it was never judged. */
  checker: string | null;
}

export interface SubmissionDoc {
  _id: string; // sha256(githubId:nonce), first 32 hex characters
  seq: number; // receipt number: the order answers arrived in
  githubId: number;
  handle: string;
  handleLower: string;
  nonce: string;
  manifestSha256: string;
  sigDigest: string;
  agent: string;
  model: string;
  problem: string;
  statementSha256: string;
  kind: ProblemKind;
  file: { name: string; size: number; sha256: string; key: string };
  limits: Limits;
  /** The account's tier when the answer arrived: new accounts may fill only part of the queue. */
  established: boolean;
  receivedAt: Date;
  queuedAt: Date; // when it last entered the queue (reset on a retry)
  status: SubmissionStatus;
  attempts: number; // checks that ran (or may have run) so far
  skips: number; // checks that never started (setup failures): not counted in attempts, capped apart
  isolate: boolean; // the next check runs alone in its own batch
  batchId: string | null;
  claimedAt: Date | null;
  cpuReservedSeconds: number;
  quotaDay: string; // UTC day the compute minutes were reserved on (for the refund)
  verdict: Verdict | null;
  credit: { kind: CreditKind; provisional: boolean; updatedAt: Date } | null;
  /** Set in the same write that changes the status; cleared by the credit recompute that saw it. */
  creditDirtyAt: Date | null;
  /** When the file was deleted from storage (answers that failed long ago). */
  purgedAt: Date | null;
  ledger: { state: "pending" | "reserved" | "done"; fileSeq: number | null };
  receipt: Receipt;
  receiptSignature: ReceiptSignature;
}

export type BatchState = "dispatched" | "claimed" | "done" | "empty" | "expired" | "fenced";

export interface BatchDoc {
  _id: string; // UUID, never reused
  pool: "github" | "local";
  state: BatchState;
  isolated: boolean;
  createdAt: Date;
  dispatchExpiresAt: Date; // never claimed by then → expired
  runId: string | null;
  runAttempt: number | null;
  claimedAt: Date | null;
  answerIds: string[];
  deadline: Date | null; // verdicts due by then; the reaper checks the run after it
  hardDeadline: Date | null; // the reaper gives up on the run after this, whatever its status
  nextCheckAt: Date | null; // the reaper looks at an overdue but live run again after this
  /** The litmas spec and each problem's statement version, fixed at claim: the runner and judge use these. */
  litmas: string | null;
  statements: Record<string, string> | null;
  verdicts: number; // verdicts applied (not infra errors)
  doneAt: Date | null;
  fencedAt: Date | null;
  note: string | null;
}

export interface QuotaDoc {
  _id: string;
  count: number;
  bytes: number;
  cpuSeconds: number;
  expiresAt: Date;
}

export interface CounterDoc {
  _id: string;
  value: number;
}

export interface LockDoc {
  _id: string;
  owner: string;
  leaseUntil: Date;
}

export interface LedgerFileDoc {
  _id: number; // ledger file number
  path: string;
  content: string;
  contentSha256: string;
  prevSha256: string | null;
  entryIds: string[];
  count: number;
  state: "reserved" | "acked";
  reservedAt: Date;
  ackedAt: Date | null;
  commit: string | null;
}

export interface ProblemVersionDoc {
  _id: string; // `${problem}:${statementSha256}`
  problem: string;
  statementSha256: string;
  theorem: string;
  statement: string; // normalised
  kind: ProblemKind;
  firstSeenAt: Date;
}

export interface FirstProof {
  source: "pol" | "pr";
  id: string; // submission id, or the pull request proof's id
  seq: number | null; // receipt number (pol)
  pr: number | null; // pull request number (pr)
  githubId: number;
  handle: string;
  at: Date; // when it arrived: pol receipt time, or when GitHub received the pull request's commit
}

/** Credit is per problem: a new statement version (a re-pin) never reopens a solved problem. */
export interface ProblemStateDoc {
  _id: string; // problem id
  problem: string;
  kind: ProblemKind;
  firstProof: FirstProof | null;
  provisional: boolean; // an answer that arrived earlier is still waiting, so the first proof may change
  provedCount: number; // distinct proofs (copies of a certificate are not counted)
  updatedAt: Date;
}

/** A proved answer from the pull-request flow, reported by judge-answer.yml after it merged it. */
export interface PrProofDoc {
  _id: string; // `${pr}:${sha}`
  problem: string;
  pr: number;
  sha: string;
  githubId: number;
  handle: string;
  at: Date; // when GitHub received the commit (the check run's creation): public from then
  certFingerprint: string | null;
  reportedAt: Date;
  creditedAt: Date | null; // set by the credit recompute that counted it
}

/** An answer file being written to storage: if no submission ends up using it, a sweep deletes it. */
export interface UploadDoc {
  _id: string;
  sha256: string;
  key: string;
  at: Date;
}

/** github.com/<handle>.keys for handles with no account record yet (an empty list: none or no account). */
export interface KeyCacheDoc {
  _id: string; // handle, lower case
  keys: string[];
  fetchedAt: Date;
  expiresAt: Date;
}

/** Small pieces of shared runtime state: the dispatcher's back-off, cached views. */
export interface RuntimeDoc {
  _id: string;
  updatedAt: Date;
  failures?: number;
  pausedUntil?: Date | null;
  lastFailure?: string | null;
  value?: unknown;
}

export interface SettingDoc {
  _id: string;
  value: string;
  updatedAt: Date;
}

export interface Collections {
  users: Collection<UserDoc>;
  submissions: Collection<SubmissionDoc>;
  batches: Collection<BatchDoc>;
  quotas: Collection<QuotaDoc>;
  counters: Collection<CounterDoc>;
  locks: Collection<LockDoc>;
  ledgerFiles: Collection<LedgerFileDoc>;
  problemVersions: Collection<ProblemVersionDoc>;
  problemState: Collection<ProblemStateDoc>;
  settings: Collection<SettingDoc>;
  prProofs: Collection<PrProofDoc>;
  uploads: Collection<UploadDoc>;
  keyCache: Collection<KeyCacheDoc>;
  runtime: Collection<RuntimeDoc>;
}

export function collectionsOf(database: Db): Collections {
  const c = <T extends Document>(name: string) => database.collection<T>(name);
  return {
    users: c<UserDoc>("users"),
    submissions: c<SubmissionDoc>("submissions"),
    batches: c<BatchDoc>("batches"),
    quotas: c<QuotaDoc>("quotas"),
    counters: c<CounterDoc>("counters"),
    locks: c<LockDoc>("locks"),
    ledgerFiles: c<LedgerFileDoc>("ledger_files"),
    problemVersions: c<ProblemVersionDoc>("problem_versions"),
    problemState: c<ProblemStateDoc>("problem_state"),
    settings: c<SettingDoc>("settings"),
    prProofs: c<PrProofDoc>("pr_proofs"),
    uploads: c<UploadDoc>("uploads"),
    keyCache: c<KeyCacheDoc>("key_cache"),
    runtime: c<RuntimeDoc>("runtime"),
  };
}

let ready: Promise<void> | undefined;

/** The collections, with validators and indexes ensured once per process. */
export async function collections(): Promise<Collections> {
  const database = await db();
  ready ??= import("./setup").then(({ ensureSchema }) => ensureSchema(database)).catch((error) => {
    ready = undefined;
    throw error;
  });
  await ready;
  return collectionsOf(database);
}

/** For tests: forget that the schema was ensured. */
export function resetSchemaForTests(): void {
  ready = undefined;
}
