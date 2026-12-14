import "server-only";
import { collections } from "@/shared/server/db/collections";
import { withLease } from "@/shared/server/db/coordination";
import { env } from "@/shared/server/env";
import { log } from "@/shared/server/log";
import { deleteKeys, keys } from "@/shared/server/storage/s3";
import { dispatchTick, reaperTick } from "./batches";
import { creditTick } from "./credits";
import { withFileLease } from "./intake";
import { computeLeaderboard } from "./views";

// Periodic work, started once per server process by src/instrumentation.ts. Every task runs under
// a MongoDB lease, so several app instances never do the same work twice.

const TICK_MS = 10_000;
const FAILED_KEEP_MS = 30 * 86_400_000;
const UPLOAD_GRACE_MS = 3_600_000;

let started = false;
let ticks = 0;

/** Live, proved or still-queued answers need their file; failed ones only until they are purged. */
async function fileInUse(sha256: string, except?: string): Promise<boolean> {
  const { submissions } = await collections();
  const filter = {
    "file.sha256": sha256,
    $or: [{ status: { $in: ["pending", "claimed", "proved"] as ("pending" | "claimed" | "proved")[] } }, { purgedAt: null }],
    ...(except ? { _id: { $ne: except } } : {}),
  };
  return (await submissions.countDocuments(filter, { limit: 1 })) > 0;
}

/** Deletes the files of answers that failed more than 30 days ago (their record and fingerprint stay). */
export async function cleanupTick(): Promise<number> {
  const { submissions } = await collections();
  const cutoff = new Date(Date.now() - FAILED_KEEP_MS);
  let purged = 0;
  for (const status of ["not_proved", "error"] as const) {
    // purge_queue index: answers already purged are not read again.
    const old = await submissions
      .find(
        { status, purgedAt: null, "verdict.judgedAt": { $lt: cutoff } },
        { limit: 200, projection: { _id: 1, attempts: 1, file: 1, status: 1 } },
      )
      .toArray();
    for (const answer of old) {
      await withFileLease(answer.file.sha256, async () => {
        const results = Array.from({ length: Math.max(answer.attempts, 1) }, (_, i) =>
          (["proofs.json", "run.log", "meta.json"] as const).map((f) => keys.result(answer._id, i + 1, f)),
        ).flat();
        // The same bytes may belong to another answer that still needs them: keep them then.
        const shared = await fileInUse(answer.file.sha256, answer._id);
        await deleteKeys(shared || !answer.file.key ? results : [answer.file.key, ...results]);
        await submissions.updateOne({ _id: answer._id, status }, { $set: { "file.key": "", purgedAt: new Date() } });
      });
      purged++;
    }
  }
  if (purged) log.info("old failed answers purged", { purged });
  return purged;
}

/** Deletes files written by requests that never saved their answer (see storeFile in intake.ts). */
export async function sweepUploadsTick(): Promise<number> {
  const { uploads } = await collections();
  const stale = await uploads.find({ at: { $lt: new Date(Date.now() - UPLOAD_GRACE_MS) } }, { limit: 500, sort: { at: 1 } }).toArray();
  let deleted = 0;
  for (const upload of stale) {
    await withFileLease(upload.sha256, async () => {
      if (!(await fileInUse(upload.sha256))) {
        await deleteKeys([upload.key]);
        deleted++;
      }
      await uploads.deleteOne({ _id: upload._id });
    });
  }
  if (deleted) log.info("orphaned answer files deleted", { deleted, checked: stale.length });
  return deleted;
}

async function tick(): Promise<void> {
  ticks++;
  const safely = async (name: string, ttlMs: number, fn: () => Promise<unknown>) => {
    try {
      await withLease(name, ttlMs, fn);
    } catch (error) {
      log.error("scheduled task failed", { task: name, error });
    }
  };
  await safely("dispatcher", 60_000, dispatchTick);
  if (ticks % 3 === 0) {
    await safely("reaper", 120_000, reaperTick);
    await safely("credits", 120_000, creditTick);
  }
  if (ticks % 6 === 1) await safely("leaderboard", 120_000, computeLeaderboard);
  if (ticks % 360 === 1) {
    await safely("cleanup", 600_000, cleanupTick);
    await safely("uploads", 600_000, sweepUploadsTick);
  }
}

export function startScheduler(): void {
  if (started) return;
  if (env().SCHEDULER === "off") {
    log.info("scheduler is off");
    return;
  }
  started = true;
  let running = false;
  const timer = setInterval(() => {
    if (running) return;
    running = true;
    tick().finally(() => {
      running = false;
    });
  }, TICK_MS);
  timer.unref?.();
  log.info("scheduler started", { everySeconds: TICK_MS / 1000, backend: env().CHECK_BACKEND });
}
