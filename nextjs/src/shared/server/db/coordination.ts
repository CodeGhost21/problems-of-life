import "server-only";
import { randomUUID } from "node:crypto";
import type { ClientSession } from "mongodb";
import { ApiError } from "../http";
import { collections } from "./collections";

// Small building blocks on MongoDB: gap-free-enough counters and leases that keep a periodic task
// running on one process at a time, even with several app instances.

/** The next value of a named counter (receipt numbers, ledger file numbers). */
export async function nextCounter(name: string, session?: ClientSession): Promise<number> {
  const { counters } = await collections();
  const doc = await counters.findOneAndUpdate(
    { _id: name },
    { $inc: { value: 1 } },
    { upsert: true, returnDocument: "after", session },
  );
  if (!doc) throw new Error(`counter ${name} did not return a value`);
  return doc.value;
}

/** Raise a counter to at least `floor` (used after a database restore, see deploy/README.md). */
export async function raiseCounter(name: string, floor: number): Promise<void> {
  const { counters } = await collections();
  await counters.updateOne({ _id: name }, { $max: { value: floor } }, { upsert: true });
}

const processId = randomUUID();

/**
 * Takes the lease `name` for `ttlMs` if nobody else holds it, runs `fn`, then lets it go.
 * Returns undefined without running `fn` when another process holds the lease.
 */
export async function withLease<T>(name: string, ttlMs: number, fn: () => Promise<T>): Promise<T | undefined> {
  const { locks } = await collections();
  const now = new Date();
  const owner = `${processId}:${randomUUID()}`;
  try {
    await locks.updateOne(
      { _id: name, leaseUntil: { $lt: now } },
      { $set: { owner, leaseUntil: new Date(now.getTime() + ttlMs) } },
      { upsert: true },
    );
  } catch (error) {
    // Upsert of a lock someone holds: the filter missed and the insert hit the _id. Not ours.
    if (isDuplicateKey(error)) return undefined;
    throw error;
  }
  const held = await locks.findOne({ _id: name, owner });
  if (!held) return undefined;
  try {
    return await fn();
  } finally {
    await locks.updateOne({ _id: name, owner }, { $set: { leaseUntil: new Date(0) } });
  }
}

/** Waits up to `waitMs` for the lease, then runs `fn` holding it. Throws 503 "busy" if it never gets it. */
export async function withLeaseWaiting<T>(name: string, ttlMs: number, waitMs: number, fn: () => Promise<T>): Promise<T> {
  const deadline = Date.now() + waitMs;
  for (let delay = 25; ; delay = Math.min(delay * 2, 400)) {
    const ran = await withLease(name, ttlMs, async () => ({ value: await fn() }));
    if (ran) return ran.value;
    if (Date.now() > deadline) throw new ApiError(503, "busy", "The server is busy. Try again in a minute.", { "retry-after": "30" });
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
}

export function isDuplicateKey(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code: unknown }).code === 11000;
}
