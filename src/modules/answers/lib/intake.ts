import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { resolveSigner, type Signer } from "@/shared/server/auth/identity";
import { SUBMIT_NAMESPACE, sigDigest, verifySshSignature } from "@/shared/server/auth/sshsig";
import { collections, type Receipt, type SubmissionDoc } from "@/shared/server/db/collections";
import { inTransaction } from "@/shared/server/db/client";
import { isDuplicateKey, nextCounter, withLeaseWaiting } from "@/shared/server/db/coordination";
import { readTokenFor, sha256Hex, signReceipt } from "@/shared/server/crypto/receipts";
import { answerIntake, takesPolAnswers } from "@/shared/answer-intake";
import { env } from "@/shared/server/env";
import { ApiError } from "@/shared/server/http";
import { log } from "@/shared/server/log";
import { keys, putAnswer } from "@/shared/server/storage/s3";
import type { SubmitResponse } from "../types";
import { catalogProblem, type CatalogProblem } from "./catalog";
import { problemSolved } from "./credits";
import { FILE_MAX_BYTES, MANIFEST_MAX_BYTES, parseManifest, type Manifest } from "./manifest";
import { checkQueueCaps, checkSiteQueue, dayKey, precheck, reserve, TIERS, type Tier } from "./quotas";
import { intakeOpen } from "./settings";

// POST /api/submissions, step by step as docs/answer-protocol.md section 2 describes. The order matters:
// cheap checks first (the manifest's time before any request to GitHub, so an old signed manifest
// replayed costs nothing), nothing written before the signature and identity are known, every limit
// read before the file is stored, and every way a retry can arrive gets the same receipt back.

export const SUBMIT_BODY_MAX_BYTES = 300_000;
const CLOCK_SKEW_MS = 15 * 60_000;

const body = z.object({
  manifest: z.string().min(1).max(MANIFEST_MAX_BYTES),
  signature: z.string().min(1).max(16_384),
  file: z.string().min(1).max(FILE_MAX_BYTES),
});

export const submissionId = (githubId: number, nonce: string) => sha256Hex(`${githubId}:${nonce}`).slice(0, 32);

/**
 * Every write of an answer file, and every purge of one (scheduler.ts), holds this file's lease: a purge
 * can never delete bytes that an answer being received is about to point at.
 */
export function withFileLease<T>(sha256: string, fn: () => Promise<T>): Promise<T> {
  return withLeaseWaiting(`file:${sha256}`, 60_000, 15_000, fn);
}

/** Notes the write first, so a write whose answer is never saved (a failed request) is swept later. */
async function storeFile(sha256: string, bytes: Buffer): Promise<{ key: string; uploadId: string }> {
  const { uploads } = await collections();
  const uploadId = randomUUID();
  await uploads.insertOne({ _id: uploadId, sha256, key: keys.answer(sha256), at: new Date() });
  try {
    return { key: await putAnswer(sha256, bytes), uploadId };
  } catch (error) {
    log.error("storing an answer failed", { error });
    throw new ApiError(503, "busy", "The answer could not be stored. Try again in a minute.", { "retry-after": "60" });
  }
}

async function forgetUpload(uploadId: string): Promise<void> {
  const { uploads } = await collections();
  await uploads.deleteOne({ _id: uploadId }).catch(() => undefined);
}

function respond(doc: SubmissionDoc, duplicate: SubmitResponse["duplicate"]): { status: 200 | 202; body: SubmitResponse } {
  return {
    status: duplicate ? 200 : 202,
    body: {
      id: doc._id,
      seq: doc.seq,
      status: doc.status,
      duplicate,
      receipt: doc.receipt,
      receiptSignature: doc.receiptSignature,
      readToken: readTokenFor(doc._id),
      statusUrl: `${env().SITE_URL.replace(/\/$/, "")}/api/submissions/${doc._id}`,
    },
  };
}

export async function submitAnswer(raw: unknown): Promise<{ status: 200 | 202; body: SubmitResponse }> {
  if (!(await intakeOpen())) throw new ApiError(503, "closed", "The site is not taking answers right now. Try again later.", { "retry-after": "600" });

  const parsed = body.safeParse(raw);
  if (!parsed.success) throw new ApiError(400, "bad_request", "The body must be JSON with `manifest`, `signature` and `file` strings.");
  const { manifest: manifestText, signature, file } = parsed.data;

  const result = parseManifest(manifestText);
  if (!result.ok) throw new ApiError(400, "bad_manifest", result.message);
  const manifest = result.manifest;

  const signed = verifySshSignature(signature, manifestText, SUBMIT_NAMESPACE);
  if (!signed.ok) {
    const why: Record<string, string> = {
      malformed: "The signature is not a valid SSH signature.",
      unsupported_key_type: "This key type is not accepted. Use an ed25519, ECDSA or RSA (2048 bits or more) key.",
      unsupported_hash: "The signature uses a hash that is not accepted (use sha256 or sha512).",
      wrong_namespace: `The signature must be made with -n ${SUBMIT_NAMESPACE}.`,
      weak_key: "RSA keys must be at least 2048 bits.",
      bad_signature: "The signature does not match the manifest.",
    };
    throw new ApiError(401, "bad_signature", why[signed.reason] ?? "The signature does not verify.");
  }
  const manifestSha256 = sha256Hex(manifestText);
  const now = new Date();
  if (Math.abs(now.getTime() - manifest.time.getTime()) > CLOCK_SKEW_MS) {
    throw new ApiError(401, "stale_request", "The manifest's time is more than 15 minutes from the server's clock. Check your clock and sign again.");
  }
  const { submissions } = await collections();

  // Only a key on the account may get a receipt back, so the account is checked before the lookup.
  const signer = await resolveSigner(manifest.handle, signed.keyType, signed.publicKey);

  // A retry of something already received (the same nonce, within the 15 minutes): the same receipt.
  const earlier = await submissions.findOne({ githubId: signer.githubId, nonce: manifest.nonce });
  if (earlier) {
    if (earlier.manifestSha256 === manifestSha256) return respond(earlier, "already_received");
    throw new ApiError(409, "nonce_reused", "This nonce was already used for another submission. Make a new one for each answer.");
  }

  const problem = catalogProblem(manifest.problem);
  if (!problem) throw new ApiError(404, "unknown_problem", `There is no problem "${manifest.problem}".`);
  if (manifest.statementSha256 !== problem.statementSha256) {
    throw new ApiError(409, "statement_changed", "The problem's statement has changed since you fetched it. Fetch it again, check your answer, and sign again.");
  }
  if (!takesPolAnswers(problem.kind, answerIntake)) {
    throw new ApiError(
      409,
      "send_as_pull_request",
      "Until pol goes live, answers to this problem are sent as pull requests (see the guide on the site). pol takes answers to pipeline tests only for now.",
    );
  }
  if (problem.kind === "problem" && (!problem.openInRepo || (await problemSolved(problem.id)))) {
    throw new ApiError(409, "problem_solved", "This problem is already proved. Pick another one.");
  }

  const bytes = Buffer.from(file, "utf8");
  if (bytes.toString("utf8") !== file || file.includes("\u0000")) throw new ApiError(400, "bad_file", "The file must be UTF-8 text with no NUL characters.");
  if (bytes.length !== manifest.file.size) throw new ApiError(400, "bad_file", `The file is ${bytes.length} bytes; the manifest says ${manifest.file.size}.`);
  const fileSha256 = createHash("sha256").update(bytes).digest("hex");
  if (fileSha256 !== manifest.file.sha256) throw new ApiError(400, "bad_file", "The file's SHA-256 does not match the manifest.");

  const tier = signer.established ? TIERS.established : TIERS.new;
  const same = await submissions.findOne({ problem: problem.id, statementSha256: problem.statementSha256, "file.sha256": fileSha256 });
  if (same) {
    if (same.githubId !== signer.githubId) throw new ApiError(409, "identical_to_an_earlier_answer", "Someone already sent exactly this answer to this problem.");
    if (same.status !== "error") return respond(same, "already_received");
    return sendAgain(same, signer, tier, bytes, now);
  }

  await checkQueueCaps(signer.githubId, problem.id, tier);
  await checkSiteQueue(signer.established);
  await precheck(signer.githubId, tier, bytes.length, problem.limits.cpuSeconds, now);

  return withFileLease(fileSha256, () => receiveNew({ signer, manifest, manifestSha256, signature, problem, bytes, fileSha256, tier, now }));
}

interface NewAnswer {
  signer: Signer;
  manifest: Manifest;
  manifestSha256: string;
  signature: string;
  problem: CatalogProblem;
  bytes: Buffer;
  fileSha256: string;
  tier: Tier;
  now: Date;
}

/** Stores the file, numbers the answer and saves it with its limits reserved. Runs holding the file's lease. */
async function receiveNew({ signer, manifest, manifestSha256, signature, problem, bytes, fileSha256, tier, now }: NewAnswer): Promise<{ status: 200 | 202; body: SubmitResponse }> {
  const { submissions } = await collections();
  const { key, uploadId } = await storeFile(fileSha256, bytes);

  // Outside the transaction on purpose: one counter document would make every intake wait on every
  // other. A failed intake leaves a gap in the numbers, which is harmless.
  const seq = await nextCounter("submission");
  const id = submissionId(signer.githubId, manifest.nonce);
  const receipt: Receipt = {
    v: 1,
    seq,
    id,
    handle: signer.handle,
    githubId: signer.githubId,
    problem: problem.id,
    statementSha256: problem.statementSha256,
    file: { name: manifest.file.name, size: bytes.length, sha256: fileSha256 },
    receivedAt: now.toISOString(),
    sigDigest: sigDigest(signature) ?? "",
  };
  const doc: SubmissionDoc = {
    _id: id,
    seq,
    githubId: signer.githubId,
    handle: signer.handle,
    handleLower: signer.handleLower,
    nonce: manifest.nonce,
    manifestSha256,
    sigDigest: receipt.sigDigest,
    agent: manifest.agent,
    model: manifest.model,
    problem: problem.id,
    statementSha256: problem.statementSha256,
    kind: problem.kind,
    file: { ...receipt.file, key },
    limits: problem.limits,
    established: signer.established,
    receivedAt: now,
    queuedAt: now,
    status: "pending",
    attempts: 0,
    skips: 0,
    isolate: false,
    batchId: null,
    claimedAt: null,
    cpuReservedSeconds: problem.limits.cpuSeconds,
    quotaDay: dayKey(now),
    verdict: null,
    credit: null,
    creditDirtyAt: null,
    purgedAt: null,
    ledger: { state: "pending", fileSeq: null },
    receipt,
    receiptSignature: signReceipt(receipt),
  };

  try {
    await inTransaction(async (session) => {
      const { problemVersions } = await collections();
      await reserve(signer.githubId, tier, bytes.length, problem.limits.cpuSeconds, now, session);
      await submissions.insertOne(doc, { session });
      await problemVersions.updateOne(
        { _id: `${problem.id}:${problem.statementSha256}` },
        {
          $setOnInsert: {
            problem: problem.id,
            statementSha256: problem.statementSha256,
            theorem: problem.theorem,
            statement: problem.statement,
            kind: problem.kind,
            firstSeenAt: now,
          },
        },
        { upsert: true, session },
      );
    });
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    // A concurrent request won the race for this nonce or these bytes: answer as a retry would be.
    const winner =
      (await submissions.findOne({ githubId: signer.githubId, nonce: manifest.nonce })) ??
      (await submissions.findOne({ problem: problem.id, statementSha256: problem.statementSha256, "file.sha256": fileSha256 }));
    if (winner && winner.githubId === signer.githubId && winner.manifestSha256 === manifestSha256) return respond(winner, "already_received");
    if (winner && winner.githubId !== signer.githubId) throw new ApiError(409, "identical_to_an_earlier_answer", "Someone already sent exactly this answer to this problem.");
    if (winner) return respond(winner, "already_received");
    throw error;
  }
  await forgetUpload(uploadId);
  log.info("answer received", { id, seq, problem: problem.id, bytes: bytes.length });
  return respond(doc, null);
}

class AlreadyMoved extends Error {}

/**
 * The same bytes again from the same account, after that answer ended in error with no verdict (the
 * check could not run): it goes back in the queue under its first receipt, so its place in the order
 * is kept. It counts against the limits like a new answer.
 */
async function sendAgain(doc: SubmissionDoc, signer: Signer, tier: Tier, bytes: Buffer, now: Date): Promise<{ status: 200 | 202; body: SubmitResponse }> {
  if (doc.ledger.state === "reserved") {
    throw new ApiError(409, "busy", "This answer's earlier result is being written to the public record. Try again in a few minutes.", { "retry-after": "300" });
  }
  await checkQueueCaps(signer.githubId, doc.problem, tier);
  await checkSiteQueue(signer.established);
  await precheck(signer.githubId, tier, bytes.length, doc.limits.cpuSeconds, now);
  const { submissions } = await collections();
  return withFileLease(doc.file.sha256, async () => {
    // Written again: an answer that failed long ago may have had its file deleted.
    const { key, uploadId } = await storeFile(doc.file.sha256, bytes);
    let moved = false;
    try {
      await inTransaction(async (session) => {
        await reserve(signer.githubId, tier, bytes.length, doc.limits.cpuSeconds, now, session);
        const out = await submissions.updateOne(
          { _id: doc._id, status: "error" },
          {
            $set: {
              status: "pending",
              attempts: 0,
              skips: 0,
              isolate: false,
              batchId: null,
              claimedAt: null,
              queuedAt: now,
              verdict: null,
              credit: null,
              creditDirtyAt: now,
              purgedAt: null,
              "file.key": key,
              established: signer.established,
              cpuReservedSeconds: doc.limits.cpuSeconds,
              quotaDay: dayKey(now),
              ledger: { state: "pending", fileSeq: null },
            },
          },
          { session },
        );
        // Sent again at the same moment from elsewhere: undo the reservation, nothing to do twice.
        if (out.modifiedCount !== 1) throw new AlreadyMoved();
      });
      moved = true;
    } catch (error) {
      if (!(error instanceof AlreadyMoved)) throw error;
    }
    await forgetUpload(uploadId);
    const current = (await submissions.findOne({ _id: doc._id })) ?? doc;
    if (moved) log.info("answer sent again", { id: doc._id, seq: doc.seq });
    return respond(current, moved ? "requeued" : "already_received");
  });
}
