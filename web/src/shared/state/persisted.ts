// Client state lives in zustand stores, one per feature, inside that feature's module
// (e.g. modules/votes/lib/votes-store.ts). A store that should survive a reload uses zustand's `persist`
// with these options: localStorage, a "pol:" name, and a version. Raise the version when the stored
// shape changes, and give `migrate` (or let the old state drop). Persist only what is safe to be stale:
// the server stays the source of truth and the store is refreshed from it.

import { createJSONStorage, type PersistOptions, type StateStorage } from "zustand/middleware";

const probe = "pol:probe";

/**
 * The browser's localStorage, once it has taken a write. Throws where there is none, where it is blocked
 * (private windows, storage turned off) or full, so zustand keeps the store in memory instead of failing
 * on every write. Undefined is the case to watch: zustand copes with a throw, not with a missing storage.
 */
export function usableStorage(): StateStorage {
  const storage = (globalThis as { localStorage?: Storage }).localStorage;
  if (!storage) throw new Error("no localStorage");
  storage.setItem(probe, "1");
  storage.removeItem(probe);
  return storage;
}

/** `persist` options for a store named `name` ("votes" is kept as "pol:votes"). */
export function persisted<S, P = S>(name: string, version: number, partialize?: (state: S) => P): PersistOptions<S, P> {
  return {
    name: `pol:${name}`,
    version,
    storage: createJSONStorage(usableStorage),
    ...(partialize ? { partialize } : {}),
  };
}
