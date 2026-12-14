import "server-only";
import { readFileSync } from "node:fs";
import { collections, type UserDoc } from "../db/collections";
import { isDuplicateKey } from "../db/coordination";
import { devKeysFile } from "../env";
import { fetchPublicKeys, getUser } from "../github/api";
import { ApiError } from "../http";
import { parseAuthorizedKeys } from "./sshsig";

// Who signed a submission: the GitHub account that lists the signing key at github.com/<handle>.keys.
// Keys are cached for 10 minutes, and read again at most once a minute per handle when the signing key
// is missing (it may have just been added). Handles with no account record yet are cached the same way,
// found or not, and the whole site reads at most KEY_READS_PER_MINUTE key lists a minute, so a flood of
// made-up or borrowed handles cannot get the server throttled by GitHub. While GitHub is down (not while
// it throttles us) known accounts keep their cached keys for up to 48 hours. The account's numeric id is
// checked whenever its key list changes and at least daily, so a handle that changed hands is never
// mixed up with its old owner.

const KEYS_FRESH_MS = 10 * 60_000;
const KEYS_RETRY_MS = 60_000;
const KEYS_STALE_MAX_MS = 48 * 3_600_000;
// Each active account costs at most one read per 10 minutes: 600 a minute covers ~6,000 accounts sending
// continuously, while a flood of made-up handles stays far below what gets a server throttled.
const KEY_READS_PER_MINUTE = 600;
const MAX_KEYS = 100;
const ID_CHECK_MS = 24 * 3_600_000;
const NEW_ACCOUNT_MS = 30 * 24 * 3_600_000;

export interface Signer {
  githubId: number;
  handle: string;
  handleLower: string;
  githubCreatedAt: Date;
  /** GitHub account at least 30 days old: full quotas and credit. */
  established: boolean;
}

interface DevKeys {
  [handleLower: string]: { id: number; createdAt: string; keys: string[] };
}

function devKeys(): DevKeys | undefined {
  const file = devKeysFile();
  if (!file) return undefined;
  const raw = JSON.parse(readFileSync(file, "utf8")) as DevKeys;
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k.toLowerCase(), v]));
}

const keyString = (type: string, blob: string) => `${type} ${blob}`;
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** At most MAX_KEYS keys are kept; the one being used is always among them. */
function capKeys(keys: string[], wanted: string): string[] {
  if (keys.length <= MAX_KEYS) return keys;
  return (keys.includes(wanted) ? [wanted, ...keys.filter((k) => k !== wanted)] : keys).slice(0, MAX_KEYS);
}

/** One read of github.com/<handle>.keys from the site's budget for this minute. */
async function spendKeyRead(now: Date): Promise<void> {
  const { quotas } = await collections();
  const busy = () => new ApiError(503, "busy", "Too many accounts are being checked right now. Try again in a minute.", { "retry-after": "60" });
  try {
    await quotas.updateOne(
      { _id: `site:keys:${now.toISOString().slice(0, 16)}`, count: { $lt: KEY_READS_PER_MINUTE } },
      { $inc: { count: 1 }, $setOnInsert: { bytes: 0, cpuSeconds: 0, expiresAt: new Date(now.getTime() + 3_600_000) } },
      { upsert: true },
    );
  } catch (error) {
    // The filter missed (the budget is spent) and the insert hit the existing counter.
    if (isDuplicateKey(error)) throw busy();
    throw error;
  }
}

export async function resolveSigner(handle: string, keyType: string, keyBlob: string): Promise<Signer> {
  const handleLower = handle.toLowerCase();
  const wanted = keyString(keyType, keyBlob);
  const { users } = await collections();
  const now = new Date();

  const dev = devKeys()?.[handleLower];
  if (dev) {
    if (!dev.keys.map((k) => k.split(/\s+/).slice(0, 2).join(" ")).includes(wanted)) throw unknownKey(handle);
    await users.updateOne(
      { _id: dev.id },
      {
        $set: { handle, handleLower, githubCreatedAt: new Date(dev.createdAt), keys: dev.keys, keysFetchedAt: now, idCheckedAt: now },
        $setOnInsert: { firstSeenAt: now, blocked: false },
      },
      { upsert: true },
    );
    return finish(await users.findOne({ _id: dev.id }));
  }

  const { keyCache } = await collections();
  let user = await users.findOne({ handleLower });
  const cached = user ? null : await keyCache.findOne({ _id: handleLower });
  let keys = user?.keys ?? cached?.keys ?? [];
  let keysFetchedAt = user?.keysFetchedAt ?? cached?.fetchedAt ?? new Date(0);
  let keysChanged = false;

  const age = now.getTime() - keysFetchedAt.getTime();
  // Read GitHub again when the cache is old, or when the key is not in it (it may have just been added),
  // but not more than once a minute per handle.
  if (age >= KEYS_FRESH_MS || (!keys.includes(wanted) && age >= KEYS_RETRY_MS)) {
    await spendKeyRead(now);
    const read = await fetchPublicKeys(handle);
    if (read.kind === "limited") {
      throw new ApiError(503, "github_unavailable", "GitHub is limiting how often its key lists can be read. Try again in a few minutes.", { "retry-after": "300" });
    }
    if (read.kind === "down") {
      if (!user || age >= KEYS_STALE_MAX_MS) {
        throw new ApiError(503, "github_unavailable", "GitHub's key list could not be read. Try again in a few minutes.", { "retry-after": "120" });
      }
    } else {
      const fresh = capKeys(read.kind === "ok" ? parseAuthorizedKeys(read.text).map((k) => keyString(k.type, k.key)) : [], wanted);
      keysChanged = !sameSet(fresh, keys);
      keys = fresh;
      keysFetchedAt = now;
      if (!user) {
        await keyCache.updateOne(
          { _id: handleLower },
          { $set: { keys, fetchedAt: now, expiresAt: new Date(now.getTime() + KEYS_FRESH_MS) } },
          { upsert: true },
        );
      }
    }
  }
  if (!keys.includes(wanted)) throw unknownKey(handle);

  const needIdCheck = !user || keysChanged || now.getTime() - user.idCheckedAt.getTime() >= ID_CHECK_MS;
  if (needIdCheck) {
    const account = await getUser(handle);
    if (!account || account.type !== "User") throw unknownKey(handle);
    if (user && user._id !== account.id) {
      // The handle now belongs to another account: the old record keeps its history but loses the name.
      await users.updateOne({ _id: user._id }, { $set: { handleLower: null } });
    }
    for (let attempt = 0; ; attempt++) {
      try {
        await users.updateOne(
          { _id: account.id },
          {
            $set: { handle: account.login, handleLower, githubCreatedAt: account.createdAt, keys, keysFetchedAt, idCheckedAt: now },
            $setOnInsert: { firstSeenAt: now, blocked: false },
          },
          { upsert: true },
        );
        break;
      } catch (error) {
        // Another record still holds the handle (a rename seen for the first time, or a race): free it once.
        if (!isDuplicateKey(error) || attempt > 0) throw error;
        await users.updateOne({ handleLower, _id: { $ne: account.id } }, { $set: { handleLower: null } });
      }
    }
    user = await users.findOne({ _id: account.id });
  } else if (user && keysFetchedAt !== user.keysFetchedAt) {
    await users.updateOne({ _id: user._id }, { $set: { keys, keysFetchedAt } });
  }
  return finish(user);
}

function finish(user: UserDoc | null): Signer {
  if (!user || !user.handleLower) throw new ApiError(503, "github_unavailable", "The account could not be checked. Try again.");
  if (user.blocked) throw new ApiError(403, "blocked", "This account may not send answers. Contact the maintainers.");
  return {
    githubId: user._id,
    handle: user.handle,
    handleLower: user.handleLower,
    githubCreatedAt: user.githubCreatedAt,
    established: Date.now() - user.githubCreatedAt.getTime() >= NEW_ACCOUNT_MS,
  };
}

function unknownKey(handle: string): ApiError {
  return new ApiError(401, "unknown_key", `This key is not listed at github.com/${handle}.keys. Add it to that GitHub account, or sign with a key that is.`);
}
