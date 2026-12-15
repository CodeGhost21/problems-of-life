// Runs before every test file (vite.config.ts, test.setupFiles). Node 26 puts a localStorage global of its
// own over jsdom's, undefined unless Node is given a file: put an in-memory one in its place, so stores
// that persist (shared/state) behave in tests as they do in a browser, on every Node version.
import { memoryStorage } from "./storage";

if (typeof globalThis.localStorage === "undefined") {
  Object.defineProperty(globalThis, "localStorage", { value: memoryStorage(), configurable: true, writable: true });
}

// The GraphQL client keeps answers in memory for the whole run: each test starts with none.
import { beforeEach } from "vitest";
import { graphql } from "../graphql/client";
beforeEach(() => graphql.reset());
