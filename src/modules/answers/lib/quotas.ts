import "server-only";
import type { ClientSession } from "mongodb";
import { collections } from "@/shared/server/db/collections";
import { isDuplicateKey } from "@/shared/server/db/coordination";
import { env } from "@/shared/server/env";
import { ApiError } from "@/shared/server/http";

// Per-account and site-wide limits (docs/answer-protocol.md 2.3, plan section 5.4). Compute minutes are
// reserved at intake at the problem's CPU limit and the unused part is given back with the verdict.
// Each limit is one conditional $inc on a counter document, inside the intake transaction: if any limit
// is reached the transaction aborts and nothing is counted. precheck() reads the same counters first,
// so an account at its limit is refused before its file is written to storage.

export interface Tier {
  perHour: number;
  dayBytes: number;
  dayFiles: number;
  dayCpuSeconds: number;
  queued: number;
  queuedPerProblem: number;
}

export const TIERS: Record<"established" | "new", Tier> = {
  established: { perHour: 60, dayBytes: 20_000_000, dayFiles: 5_000, dayCpuSeconds: 120 * 60, queued: 50, queuedPerProblem: 5 },
  new: { perHour: 10, dayBytes: 2_000_000, dayFiles: 200, dayCpuSeconds: 20 * 60, queued: 10, queuedPerProblem: 5 },
};

const SITE_SHARDS = 16;
export const SITE = { dayBytes: 2_000_000_000, daySubmissions: 200_000 };

const HOUR_MS = 3_600_000;
const pad = (n: number) => String(n).padStart(2, "0");
export const dayKey = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
const hourKey = (d: Date) => `${dayKey(d)}${pad(d.getUTCHours())}`;

function secondsUntilNextHour(now: Date): number {
  return Math.max(1, Math.ceil((HOUR_MS - (now.getTime() % HOUR_MS)) / 1000));
}

function secondsUntilTomorrow(now: Date): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(1, Math.ceil((next - now.getTime()) / 1000));
}

const hourFull = (tier: Tier, now: Date) =>
  new ApiError(429, "rate_limited", `That is ${tier.perHour} answers this hour. Try again later.`, { "retry-after": String(secondsUntilNextHour(now)) });
const dayFull = (now: Date) =>
  new ApiError(429, "rate_limited", "That is your daily allowance of answers or check time. Try again tomorrow (UTC).", { "retry-after": String(secondsUntilTomorrow(now)) });
const siteFull = (now: Date) =>
  new ApiError(503, "busy", "The site has taken all the answers it can for today. Try again tomorrow (UTC).", { "retry-after": String(secondsUntilTomorrow(now)) });
const tooSlow = (now: Date) =>
  new ApiError(429, "rate_limited", "This problem's check takes longer than your daily allowance of check time.", { "retry-after": String(secondsUntilTomorrow(now)) });

const siteShardLimits = () => ({ count: Math.ceil(SITE.daySubmissions / SITE_SHARDS), bytes: Math.floor(SITE.dayBytes / SITE_SHARDS) });

/**
 * The queue is never longer than the checkers can work through in a few hours (MAX_PENDING), and new
 * accounts may fill at most half of it, so a flood of fresh accounts cannot shut everyone else out.
 */
export async function checkSiteQueue(established: boolean): Promise<void> {
  const { submissions } = await collections();
  const max = env().MAX_PENDING;
  const busy = new ApiError(503, "busy", "The queue of answers to check is full. Try again in a few minutes.", { "retry-after": "300" });
  if ((await submissions.countDocuments({ status: "pending" }, { limit: max })) >= max) throw busy;
  if (!established) {
    const share = Math.ceil(max / 2);
    if ((await submissions.countDocuments({ status: "pending", established: false }, { limit: share })) >= share) throw busy;
  }
}

/** Reads the counters reserve() will raise, so an account at a limit is refused before anything is stored. */
export async function precheck(githubId: number, tier: Tier, bytes: number, cpuSeconds: number, now: Date): Promise<void> {
  if (cpuSeconds > tier.dayCpuSeconds) throw tooSlow(now);
  const { quotas } = await collections();
  const site = siteShardLimits();
  const [hour, day, shard] = await Promise.all([
    quotas.findOne({ _id: `u:${githubId}:h:${hourKey(now)}` }),
    quotas.findOne({ _id: `u:${githubId}:d:${dayKey(now)}` }),
    quotas.findOne({ _id: `site:d:${dayKey(now)}:${githubId % SITE_SHARDS}` }),
  ]);
  if (hour && hour.count >= tier.perHour) throw hourFull(tier, now);
  if (day && (day.count >= tier.dayFiles || day.bytes > tier.dayBytes - bytes || day.cpuSeconds > tier.dayCpuSeconds - cpuSeconds)) throw dayFull(now);
  if (shard && (shard.count >= site.count || shard.bytes > site.bytes - bytes)) throw siteFull(now);
}

/** Answers this account still has waiting, overall and for one problem, checked before anything is stored. */
export async function checkQueueCaps(githubId: number, problem: string, tier: Tier): Promise<void> {
  const { submissions } = await collections();
  const waiting = { githubId, status: { $in: ["pending", "claimed"] as ("pending" | "claimed")[] } };
  const [all, forProblem] = await Promise.all([
    submissions.countDocuments(waiting, { limit: tier.queued }),
    submissions.countDocuments({ ...waiting, problem }, { limit: tier.queuedPerProblem }),
  ]);
  if (all >= tier.queued) {
    throw new ApiError(429, "rate_limited", `You have ${tier.queued} answers waiting to be checked. Wait for some verdicts first.`, { "retry-after": "120" });
  }
  if (forProblem >= tier.queuedPerProblem) {
    throw new ApiError(429, "rate_limited", `You have ${tier.queuedPerProblem} answers to this problem waiting. Wait for their verdicts first.`, { "retry-after": "120" });
  }
}

/** Reserves one submission of `bytes` and `cpuSeconds` for this account and the site, inside `session`. */
export async function reserve(githubId: number, tier: Tier, bytes: number, cpuSeconds: number, now: Date, session: ClientSession): Promise<void> {
  const { quotas } = await collections();
  if (cpuSeconds > tier.dayCpuSeconds) throw tooSlow(now);
  const twoDays = new Date(now.getTime() + 2 * 86_400_000);

  const tryInc = async (id: string, filter: object, inc: Record<string, number>, error: () => ApiError) => {
    try {
      const out = await quotas.updateOne(
        { _id: id, ...filter },
        { $inc: inc, $setOnInsert: { expiresAt: twoDays } },
        { upsert: true, session },
      );
      if (out.matchedCount === 0 && out.upsertedCount === 0) throw error();
    } catch (e) {
      if (isDuplicateKey(e)) throw error();
      throw e;
    }
  };

  await tryInc(`u:${githubId}:h:${hourKey(now)}`, { count: { $lt: tier.perHour } }, { count: 1 }, () => hourFull(tier, now));
  await tryInc(
    `u:${githubId}:d:${dayKey(now)}`,
    { count: { $lt: tier.dayFiles }, bytes: { $lte: tier.dayBytes - bytes }, cpuSeconds: { $lte: tier.dayCpuSeconds - cpuSeconds } },
    { count: 1, bytes, cpuSeconds },
    () => dayFull(now),
  );
  const site = siteShardLimits();
  await tryInc(
    `site:d:${dayKey(now)}:${githubId % SITE_SHARDS}`,
    { count: { $lt: site.count }, bytes: { $lte: site.bytes - bytes } },
    { count: 1, bytes },
    () => siteFull(now),
  );
}

/** Gives back the check time an answer did not use. Best effort: a day that has expired is skipped. */
export async function refundCpu(githubId: number, quotaDay: string, seconds: number): Promise<void> {
  if (seconds <= 0) return;
  const { quotas } = await collections();
  await quotas.updateOne({ _id: `u:${githubId}:d:${quotaDay}`, cpuSeconds: { $gte: seconds } }, { $inc: { cpuSeconds: -seconds } });
}
