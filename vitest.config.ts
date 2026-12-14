import path from "node:path";
import { defineConfig } from "vitest/config";

// Unit and integration tests for the server code (src/**/*.test.ts). The site itself has none.
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "@data": path.resolve(import.meta.dirname, "data"),
      // "server-only" throws outside a React Server Component build; tests import server code directly.
      "server-only": path.resolve(import.meta.dirname, "src/shared/server/testing/server-only-stub.ts"),
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
