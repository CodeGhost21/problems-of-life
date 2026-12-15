// A tab opened before a deploy still asks for the old build's chunks (ProfilePage-<old hash>.js),
// and those are gone: the browser says "Failed to fetch dynamically imported module" (Sentry
// PROBLEMSOFLIFE-WEB-1). Loading the page again fetches the new index.html and its new chunks.

const key = "pol:stale-chunk-reload";
/** One reload in this long at most, so a chunk that is really missing shows the error page, not a loop. */
const minGapMs = 30_000;

// Chrome, Firefox, Safari and Vite's own CSS preload say it in different words.
const staleChunk = /dynamically imported module|Importing a module script failed|Unable to preload CSS/i;

export function isStaleChunkError(error: unknown): boolean {
  return error instanceof Error && staleChunk.test(error.message);
}

interface Env {
  storage: Pick<Storage, "getItem" | "setItem">;
  reload: () => void;
  now: () => number;
}

function browserEnv(): Env {
  return { storage: sessionStorage, reload: () => location.reload(), now: Date.now };
}

/**
 * Runs load(). When it fails because this tab's build is stale, it loads the page again (once in
 * 30 seconds) and never settles, so nothing shows while the page reloads. Any other error, or a
 * second failure soon after a reload, is thrown as it was.
 */
export async function loadFresh<T>(load: () => Promise<T>, env: Env = browserEnv()): Promise<T> {
  try {
    return await load();
  } catch (error) {
    if (!isStaleChunkError(error)) throw error;
    let last: number;
    try {
      last = Number(env.storage.getItem(key)) || 0;
    } catch {
      // Storage can be off (private mode, blocked cookies): then never reload, show the error.
      throw error;
    }
    const now = env.now();
    if (now - last < minGapMs) throw error;
    try {
      env.storage.setItem(key, String(now));
    } catch {
      throw error;
    }
    env.reload();
    return new Promise<T>(() => {});
  }
}
