// Client state lives in zustand stores, one per feature, inside that feature's module
// (e.g. modules/votes/lib/votes-store.ts). A store that should survive a reload uses zustand's `persist`
// with these options: localStorage, a "pol:" name, and a version. Raise the version when the stored
// shape changes, and give `migrate` (or let the old state drop). Persist only what is safe to be stale:
// the server stays the source of truth and the store is refreshed from it.

import { createJSONStorage, type PersistOptions } from "zustand/middleware";

/** `persist` options for a store named `name` ("votes" is kept as "pol:votes"). */
export function persisted<S, P = S>(name: string, version: number, partialize?: (state: S) => P): PersistOptions<S, P> {
  return {
    name: `pol:${name}`,
    version,
    storage: createJSONStorage(() => localStorage),
    ...(partialize ? { partialize } : {}),
  };
}
