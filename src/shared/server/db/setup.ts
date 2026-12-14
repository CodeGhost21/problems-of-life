import "server-only";
import type { Db, Document, IndexDescription } from "mongodb";
import { log } from "../log";

// Creates every collection with a JSON Schema validator and its indexes. Safe to run on every start:
// existing collections get the current validator (collMod), and createIndexes skips what exists.

const str = { bsonType: "string" };
const num = { bsonType: ["int", "long", "double"] };
const date = { bsonType: "date" };
const bool = { bsonType: "bool" };
const nullable = (schema: Document) => ({ bsonType: [...[schema.bsonType].flat(), "null"] });
const hex64 = { bsonType: "string", pattern: "^[0-9a-f]{64}$" };

const validators: Record<string, Document> = {
  users: {
    bsonType: "object",
    required: ["_id", "handle", "handleLower", "githubCreatedAt", "keys", "keysFetchedAt", "idCheckedAt", "firstSeenAt", "blocked"],
    properties: {
      _id: num,
      handle: str,
      handleLower: nullable(str),
      githubCreatedAt: date,
      keys: { bsonType: "array", items: str, maxItems: 100 },
      keysFetchedAt: date,
      idCheckedAt: date,
      firstSeenAt: date,
      blocked: bool,
    },
  },
  submissions: {
    bsonType: "object",
    required: [
      "_id", "seq", "githubId", "handle", "handleLower", "nonce", "manifestSha256", "sigDigest", "agent", "model",
      "problem", "statementSha256", "kind", "file", "limits", "receivedAt", "queuedAt", "status", "attempts",
      "isolate", "batchId", "cpuReservedSeconds", "quotaDay", "verdict", "credit", "ledger", "receipt", "receiptSignature",
    ],
    properties: {
      _id: { bsonType: "string", pattern: "^[0-9a-f]{32}$" },
      seq: num,
      githubId: num,
      handle: str,
      handleLower: str,
      nonce: { bsonType: "string", pattern: "^[0-9a-f]{32}$" },
      manifestSha256: hex64,
      sigDigest: hex64,
      agent: { bsonType: "string", maxLength: 100 },
      model: { bsonType: "string", maxLength: 100 },
      problem: { bsonType: "string", pattern: "^[a-z0-9][a-z0-9-]{0,62}$" },
      statementSha256: hex64,
      kind: { enum: ["problem", "pipeline-test"] },
      file: {
        bsonType: "object",
        required: ["name", "size", "sha256", "key"],
        properties: { name: str, size: num, sha256: hex64, key: str },
      },
      status: { enum: ["pending", "claimed", "proved", "not_proved", "error"] },
      established: bool,
      attempts: num,
      skips: num,
      isolate: bool,
      batchId: nullable(str),
      verdict: { bsonType: ["object", "null"] },
      credit: { bsonType: ["object", "null"] },
      creditDirtyAt: nullable(date),
      purgedAt: nullable(date),
      ledger: {
        bsonType: "object",
        required: ["state", "fileSeq"],
        properties: { state: { enum: ["pending", "reserved", "done"] }, fileSeq: nullable(num) },
      },
    },
  },
  batches: {
    bsonType: "object",
    required: ["_id", "pool", "state", "isolated", "createdAt", "dispatchExpiresAt", "runId", "runAttempt", "answerIds"],
    properties: {
      _id: str,
      pool: { enum: ["github", "local"] },
      state: { enum: ["dispatched", "claimed", "done", "empty", "expired", "fenced"] },
      isolated: bool,
      runId: nullable(str),
      runAttempt: nullable(num),
      answerIds: { bsonType: "array", items: str, maxItems: 50 },
      litmas: nullable(str),
      statements: { bsonType: ["object", "null"] },
      verdicts: num,
    },
  },
  pr_proofs: {
    bsonType: "object",
    required: ["_id", "problem", "pr", "sha", "githubId", "handle", "at", "certFingerprint", "reportedAt", "creditedAt"],
    properties: {
      _id: str,
      problem: { bsonType: "string", pattern: "^[a-z0-9][a-z0-9-]{0,62}$" },
      pr: num,
      sha: { bsonType: "string", pattern: "^[0-9a-f]{40}$" },
      githubId: num,
      handle: str,
      at: date,
      certFingerprint: { bsonType: ["string", "null"], pattern: "^[0-9a-f]{64}$" },
      reportedAt: date,
      creditedAt: nullable(date),
    },
  },
  uploads: {
    bsonType: "object",
    required: ["_id", "sha256", "key", "at"],
    properties: { _id: str, sha256: hex64, key: str, at: date },
  },
  ledger_files: {
    bsonType: "object",
    required: ["_id", "path", "content", "contentSha256", "prevSha256", "entryIds", "count", "state", "reservedAt"],
    properties: { _id: num, path: str, content: str, contentSha256: hex64, state: { enum: ["reserved", "acked"] } },
  },
};

const indexes: Record<string, IndexDescription[]> = {
  users: [
    { key: { handleLower: 1 }, name: "handle_unique", unique: true, partialFilterExpression: { handleLower: { $type: "string" } } },
  ],
  submissions: [
    { key: { seq: 1 }, name: "seq_unique", unique: true },
    { key: { githubId: 1, nonce: 1 }, name: "nonce_unique", unique: true },
    // The same bytes may be sent once per problem version; a copy by someone else is refused.
    { key: { problem: 1, statementSha256: 1, "file.sha256": 1 }, name: "answer_unique", unique: true },
    { key: { status: 1, isolate: -1, seq: 1 }, name: "queue" },
    // How many waiting answers came from new accounts (they may fill only part of the queue).
    { key: { status: 1, established: 1 }, name: "queue_by_tier" },
    { key: { batchId: 1, status: 1 }, name: "by_batch" },
    { key: { problem: 1, seq: -1 }, name: "by_problem_recent" },
    // Counts on the problem page, the proved answers credit reads, and "is an earlier answer waiting".
    { key: { problem: 1, status: 1, seq: 1 }, name: "by_problem_status" },
    { key: { githubId: 1, status: 1 }, name: "by_user_status" },
    { key: { status: 1, kind: 1, githubId: 1 }, name: "by_status_kind_user" },
    { key: { "file.sha256": 1 }, name: "by_file" },
    { key: { "ledger.state": 1, "verdict.judgedAt": 1 }, name: "ledger_pending" },
    // Failed answers whose files are still stored, oldest verdict first.
    { key: { status: 1, purgedAt: 1, "verdict.judgedAt": 1 }, name: "purge_queue" },
    { key: { creditDirtyAt: 1 }, name: "credit_dirty", partialFilterExpression: { creditDirtyAt: { $type: "date" } } },
  ],
  batches: [
    { key: { state: 1, createdAt: 1 }, name: "by_state" },
    { key: { state: 1, deadline: 1 }, name: "by_deadline" },
    { key: { runId: 1 }, name: "by_run" },
  ],
  quotas: [{ key: { expiresAt: 1 }, name: "expire", expireAfterSeconds: 0 }],
  locks: [{ key: { leaseUntil: 1 }, name: "stale_locks", expireAfterSeconds: 86_400 }],
  ledger_files: [{ key: { state: 1, _id: 1 }, name: "by_state" }],
  problem_versions: [{ key: { problem: 1 }, name: "by_problem" }],
  problem_state: [{ key: { "firstProof.githubId": 1 }, name: "by_first_prover" }],
  pr_proofs: [
    { key: { problem: 1, at: 1 }, name: "by_problem" },
    { key: { githubId: 1 }, name: "by_user" },
    { key: { creditedAt: 1, reportedAt: 1 }, name: "uncredited" },
  ],
  uploads: [{ key: { at: 1 }, name: "by_age" }],
  key_cache: [{ key: { expiresAt: 1 }, name: "expire", expireAfterSeconds: 0 }],
};

const allCollections = [
  "users", "submissions", "batches", "quotas", "counters", "locks", "ledger_files",
  "problem_versions", "problem_state", "settings", "pr_proofs", "uploads", "key_cache", "runtime",
];

export async function ensureSchema(database: Db): Promise<void> {
  const existing = new Set((await database.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));
  for (const name of allCollections) {
    const validator = validators[name] ? { $jsonSchema: validators[name] } : undefined;
    if (!existing.has(name)) {
      try {
        await database.createCollection(name, validator ? { validator, validationLevel: "strict", validationAction: "error" } : {});
      } catch (error) {
        // Another process created it first.
        if (!(error instanceof Error && /already exists/i.test(error.message))) throw error;
      }
    } else if (validator) {
      await database.command({ collMod: name, validator, validationLevel: "strict", validationAction: "error" });
    }
    const wanted = indexes[name];
    if (wanted?.length) await database.collection(name).createIndexes(wanted);
  }
  log.info("database schema ready", { collections: allCollections.length });
}
