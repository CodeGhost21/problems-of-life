// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { memoryStorage } from "@/shared/testing/storage";
import { persisted, usableStorage } from "./persisted";

beforeEach(() => vi.stubGlobal("localStorage", memoryStorage()));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

type Counter = { n: number; add: () => void };
const makeStore = () =>
  create<Counter>()(persist((put) => ({ n: 0, add: () => put((s) => ({ n: s.n + 1 })) }), persisted<Counter>("counter", 1)));

describe("persisted stores", () => {
  it("keeps the state in localStorage under a pol: name", () => {
    makeStore().getState().add();
    expect(JSON.parse(localStorage.getItem("pol:counter")!).state.n).toBe(1);
  });

  it("keeps working in memory when the browser has no usable localStorage", () => {
    vi.stubGlobal("localStorage", undefined);
    expect(() => usableStorage()).toThrow();
    const store = makeStore();
    expect(() => store.getState().add()).not.toThrow();
    expect(store.getState().n).toBe(1);
  });

  it("keeps working in memory when localStorage refuses writes", () => {
    vi.spyOn(localStorage, "setItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    const store = makeStore();
    expect(() => store.getState().add()).not.toThrow();
    expect(store.getState().n).toBe(1);
  });
});
