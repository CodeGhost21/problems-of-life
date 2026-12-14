import { collections } from "@/shared/server/db/collections";
import { handle, json } from "@/shared/server/http";
import { storageReachable } from "@/shared/server/storage/s3";

// GET /api/health: can the API reach MongoDB and S3, and how long is the queue. No secrets. Public, so the
// result is reused for 10 seconds and only one check runs at a time, however often it is called.

interface Health {
  ok: boolean;
  database: boolean;
  storage: boolean;
  queue: { pending: number; checking: number; batches: number } | null;
}

let last: { at: number; value: Promise<Health> } | undefined;

async function check(): Promise<Health> {
  let database = false;
  let queue: Health["queue"] = null;
  try {
    const { submissions, batches } = await collections();
    // Counted from indexes, and capped: past the cap the exact number does not matter here.
    const [pending, checking, inFlight] = await Promise.all([
      submissions.countDocuments({ status: "pending" }, { limit: 100_000 }),
      submissions.countDocuments({ status: "claimed" }, { limit: 100_000 }),
      batches.countDocuments({ state: { $in: ["dispatched", "claimed"] } }, { limit: 10_000 }),
    ]);
    database = true;
    queue = { pending, checking, batches: inFlight };
  } catch {
    database = false;
  }
  const storage = await storageReachable().catch(() => false);
  return { ok: database && storage, database, storage, queue };
}

export async function GET() {
  return handle("GET /api/health", async () => {
    if (!last || Date.now() - last.at > 10_000) last = { at: Date.now(), value: check() };
    const health = await last.value;
    return json(health, health.ok ? 200 : 503);
  });
}

export const dynamic = "force-dynamic";
