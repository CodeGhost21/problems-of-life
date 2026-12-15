import { describe, expect, it, vi } from "vitest";
import { handlePreloadError, isStaleChunkError, loadFresh } from "./stale-chunk";

const stale = () =>
  Promise.reject(new TypeError("Failed to fetch dynamically imported module: https://problemsoflife.xyz/assets/ProfilePage-efCg92oi.js"));

function env(start = 1_000_000) {
  const store = new Map<string, string>();
  let now = start;
  return {
    reload: vi.fn(),
    storage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) },
    now: () => now,
    advance: (ms: number) => (now += ms),
  };
}

// Never settles: resolves to "pending" if the promise has not settled after a tick.
const settled = (p: Promise<unknown>) =>
  Promise.race([p.then(() => "resolved", () => "rejected"), new Promise((r) => setTimeout(() => r("pending"), 0))]);

describe("loadFresh", () => {
  it("returns what loads", async () => {
    const e = env();
    await expect(loadFresh(() => Promise.resolve(1), e)).resolves.toBe(1);
    expect(e.reload).not.toHaveBeenCalled();
  });

  // Sentry PROBLEMSOFLIFE-WEB-1: a tab from before a deploy asked for a chunk the new build does not have.
  it("reloads the page once when the tab's build is stale", async () => {
    const e = env();
    expect(await settled(loadFresh(stale, e))).toBe("pending");
    expect(e.reload).toHaveBeenCalledTimes(1);
  });

  it("shows the error instead of reloading again within 30 seconds", async () => {
    const e = env();
    void loadFresh(stale, e);
    await Promise.resolve();
    e.advance(5_000);
    await expect(loadFresh(stale, e)).rejects.toThrow("dynamically imported module");
    expect(e.reload).toHaveBeenCalledTimes(1);
    e.advance(30_000);
    expect(await settled(loadFresh(stale, e))).toBe("pending");
    expect(e.reload).toHaveBeenCalledTimes(2);
  });

  // vite:preloadError took over: Vite then resolves the import to undefined while the page reloads.
  it("never settles when the import resolves to nothing", async () => {
    const e = env();
    expect(await settled(loadFresh(() => Promise.resolve(undefined), e))).toBe("pending");
  });

  it("shares the reload window with the preload handler", async () => {
    const e = env();
    const event = { preventDefault: vi.fn() };
    handlePreloadError(event, e);
    e.advance(5_000);
    await expect(loadFresh(stale, e)).rejects.toThrow("dynamically imported module");
    expect(e.reload).toHaveBeenCalledTimes(1);
  });

  it("throws other errors as they are", async () => {
    const e = env();
    await expect(loadFresh(() => Promise.reject(new Error("boom")), e)).rejects.toThrow("boom");
    expect(e.reload).not.toHaveBeenCalled();
  });

  it("shows the error when storage is off", async () => {
    const e = env();
    e.storage.getItem = () => {
      throw new Error("SecurityError");
    };
    await expect(loadFresh(stale, e)).rejects.toThrow("dynamically imported module");
    expect(e.reload).not.toHaveBeenCalled();
  });
});

describe("handlePreloadError", () => {
  it("reloads and stops the error only when it reloads", () => {
    const e = env();
    const first = { preventDefault: vi.fn() };
    handlePreloadError(first, e);
    expect(first.preventDefault).toHaveBeenCalledTimes(1);
    expect(e.reload).toHaveBeenCalledTimes(1);
    e.advance(5_000);
    const second = { preventDefault: vi.fn() };
    handlePreloadError(second, e);
    expect(second.preventDefault).not.toHaveBeenCalled();
    expect(e.reload).toHaveBeenCalledTimes(1);
    e.advance(60_000);
    handlePreloadError({ preventDefault: vi.fn() }, e);
    expect(e.reload).toHaveBeenCalledTimes(2);
  });
});

describe("isStaleChunkError", () => {
  it("knows each browser's words", () => {
    expect(isStaleChunkError(new TypeError("Failed to fetch dynamically imported module: x"))).toBe(true);
    expect(isStaleChunkError(new TypeError("error loading dynamically imported module: x"))).toBe(true);
    expect(isStaleChunkError(new TypeError("Importing a module script failed."))).toBe(true);
    expect(isStaleChunkError(new Error("Unable to preload CSS for /assets/a.css"))).toBe(true);
    expect(isStaleChunkError(new Error("boom"))).toBe(false);
    expect(isStaleChunkError("Failed to fetch dynamically imported module")).toBe(false);
  });
});
