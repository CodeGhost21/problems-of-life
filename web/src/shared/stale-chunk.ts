// A tab opened before a deploy still asks for the old build's chunks (ProfilePage-<old hash>.js),
// and those are gone: the browser says "Failed to fetch dynamically imported module" (Sentry
// PROBLEMSOFLIFE-WEB-1). Loading the page again fetches the new index.html and its new chunks.

const key = "pol:reloaded-for-chunk";
/** One reload in this long at most, so a chunk that is really missing shows the error page, not a loop. */
const minGapMs = 60_000;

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
 * The one guard for both ways a stale build shows up (the vite:preloadError event in main.tsx and
 * loadFresh below). Loads the page again and returns true, once in 60 seconds. Returns false, and
 * does not reload, when storage is off or a reload already happened in that time.
 */
export function reloadForStaleBuild(env: Env = browserEnv()): boolean {
  try {
    const now = env.now();
    if (now - (Number(env.storage.getItem(key)) || 0) < minGapMs) return false;
    env.storage.setItem(key, String(now));
  } catch {
    // Storage can be off (private mode, blocked cookies): then never reload, show the error.
    return false;
  }
  env.reload();
  return true;
}

/**
 * Handler for Vite's vite:preloadError event. It stops the error only when it reloads: Vite then
 * resolves the import to undefined, which loadFresh treats as "the page is reloading".
 */
export function handlePreloadError(event: { preventDefault: () => void }, env: Env = browserEnv()): void {
  if (reloadForStaleBuild(env)) event.preventDefault();
}

/**
 * Runs load(). When it fails because this tab's build is stale, it reloads through the same guard
 * and never settles, so nothing shows while the page reloads. It also never settles when load()
 * gives back nothing: handlePreloadError took over and the page is reloading. Any other error, or a
 * second failure soon after a reload, is thrown as it was.
 */
export async function loadFresh<T>(load: () => Promise<T>, env: Env = browserEnv()): Promise<T> {
  try {
    const loaded = await load();
    if (loaded == null) return new Promise<T>(() => {});
    return loaded;
  } catch (error) {
    if (isStaleChunkError(error) && reloadForStaleBuild(env)) return new Promise<T>(() => {});
    throw error;
  }
}
