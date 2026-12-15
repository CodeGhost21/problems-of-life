// A localStorage for tests. jsdom has one, but Node 26 puts its own global over it, undefined unless Node
// is given a file, so tests that keep state stub this in: `vi.stubGlobal("localStorage", memoryStorage())`.

/** An in-memory Storage with the same methods as the browser's. */
export function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    key: (i) => [...items.keys()][i] ?? null,
    getItem: (k) => items.get(k) ?? null,
    setItem: (k, v) => void items.set(k, String(v)),
    removeItem: (k) => void items.delete(k),
    clear: () => items.clear(),
  };
}
