import "server-only";
import { z } from "zod";
import type { WorkflowIdentity } from "@/shared/server/auth/oidc";
import { collections, type LedgerFileDoc } from "@/shared/server/db/collections";
import { nextCounter, withLeaseWaiting } from "@/shared/server/db/coordination";
import { canonicalJson, sha256Hex } from "@/shared/server/crypto/receipts";
import { ApiError } from "@/shared/server/http";
import { log } from "@/shared/server/log";

// The public record on branch `ledger` (docs/answer-protocol.md section 6). Files are handed out one at
// a time: until the workflow acknowledges a file, every reserve returns that same file, so a crash
// between the push and the acknowledgement can never write an answer twice.

const MAX_ENTRIES = 5_000;

export interface LedgerReservation {
  ledgerSeq: number | null;
  path: string | null;
  content: string | null;
}

const pad = (n: number, width: number) => String(n).padStart(width, "0");

export async function reserveLedgerFile(identity: WorkflowIdentity): Promise<LedgerReservation> {
  void identity;
  return withLeaseWaiting("ledger", 60_000, 30_000, async () => {
    const { ledgerFiles, submissions } = await collections();
    const open = await ledgerFiles.findOne({ state: "reserved" }, { sort: { _id: 1 } });
    if (open) return { ledgerSeq: open._id, path: open.path, content: open.content };

    const entries = await submissions
      .find(
        { "ledger.state": "pending", status: { $in: ["proved", "not_proved", "error"] } },
        { sort: { "verdict.judgedAt": 1, seq: 1 }, limit: MAX_ENTRIES },
      )
      .toArray();
    if (!entries.length) return { ledgerSeq: null, path: null, content: null };

    const previous = await ledgerFiles.findOne({ state: "acked" }, { sort: { _id: -1 }, projection: { contentSha256: 1 } });
    const fileSeq = await nextCounter("ledgerFile");
    const now = new Date();
    const header = canonicalJson({ ledger: 1, file: fileSeq, prev: previous?.contentSha256 ?? null, count: entries.length, createdAt: now.toISOString() });
    const lines = entries.map((e) =>
      canonicalJson({
        seq: e.seq,
        id: e._id,
        handle: e.handle,
        githubId: e.githubId,
        problem: e.problem,
        statement: e.statementSha256,
        file: e.file.sha256,
        receivedAt: e.receivedAt.toISOString(),
        result: e.verdict?.result ?? e.status,
        cert: e.verdict?.certFingerprint ?? null,
        judgedAt: e.verdict?.judgedAt.toISOString() ?? null,
        // The litmas commit this answer was run and judged with (null when it could not be checked).
        checker: e.verdict?.checker ?? null,
      }),
    );
    const content = `${[header, ...lines].join("\n")}\n`;
    const path = `ledger/${now.getUTCFullYear()}/${pad(now.getUTCMonth() + 1, 2)}/${pad(fileSeq, 6)}.jsonl`;
    const file: LedgerFileDoc = {
      _id: fileSeq,
      path,
      content,
      contentSha256: sha256Hex(content),
      prevSha256: previous?.contentSha256 ?? null,
      entryIds: entries.map((e) => e._id),
      count: entries.length,
      state: "reserved",
      reservedAt: now,
      ackedAt: null,
      commit: null,
    };
    await ledgerFiles.insertOne(file);
    await submissions.updateMany({ _id: { $in: file.entryIds }, "ledger.state": "pending" }, { $set: { "ledger.state": "reserved", "ledger.fileSeq": fileSeq } });
    log.info("ledger file reserved", { file: fileSeq, entries: entries.length });
    return { ledgerSeq: fileSeq, path, content };
  });
}

const ackSchema = z.object({ ledgerSeq: z.number().int().min(1), commit: z.string().regex(/^[0-9a-f]{40}$/) });

export async function ackLedgerFile(identity: WorkflowIdentity, raw: unknown): Promise<{ acked: boolean }> {
  void identity;
  const parsed = ackSchema.safeParse(raw);
  if (!parsed.success) throw new ApiError(400, "bad_request", "Send { ledgerSeq, commit } with a full commit sha.");
  const { ledgerFiles, submissions } = await collections();
  const file = await ledgerFiles.findOneAndUpdate(
    { _id: parsed.data.ledgerSeq, state: "reserved" },
    { $set: { state: "acked", ackedAt: new Date(), commit: parsed.data.commit } },
    { returnDocument: "after" },
  );
  if (!file) {
    const existing = await ledgerFiles.findOne({ _id: parsed.data.ledgerSeq });
    if (existing?.state === "acked") return { acked: true };
    throw new ApiError(404, "unknown_file", "There is no such reserved ledger file.");
  }
  // Only entries still in this file: an answer sent again since then has a new verdict to publish.
  await submissions.updateMany({ _id: { $in: file.entryIds }, "ledger.fileSeq": file._id }, { $set: { "ledger.state": "done" } });
  log.info("ledger file acknowledged", { file: file._id, commit: parsed.data.commit });
  return { acked: true };
}
