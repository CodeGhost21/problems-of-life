import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { sentryVitePlugin } from "@sentry/vite-plugin";
import { defineConfig } from "vitest/config";
import { defines } from "./vite/defines.ts";
import { persistedQueries } from "./vite/persisted-queries.ts";
import { siteFiles } from "./vite/site-files.ts";

// The API server serves /api; in development Vite proxies to it.
const api = process.env.POL_API_URL ?? "http://127.0.0.1:8080";

// Source maps go to Sentry and never to the server. With SENTRY_AUTH_TOKEN (deploy-site.yml) the plugin
// uploads them and then deletes them from dist; SENTRY_URL, SENTRY_ORG and SENTRY_PROJECT come from the
// environment too. Without all four the maps are not written at all.
const sentryReady = ["SENTRY_URL", "SENTRY_ORG", "SENTRY_PROJECT"].every((name) => process.env[name]?.trim());
const sentryToken = sentryReady ? process.env.SENTRY_AUTH_TOKEN?.trim() : undefined;
const sentry = sentryToken
  ? [
      sentryVitePlugin({
        authToken: sentryToken,
        release: { name: process.env.SENTRY_RELEASE?.trim() || undefined },
        sourcemaps: { filesToDeleteAfterUpload: ["./dist/**/*.map"] },
        telemetry: false,
      }),
    ]
  : [];

export default defineConfig({
  plugins: [react(), tailwindcss(), defines(), siteFiles(), persistedQueries(), ...sentry],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  server: { port: 5173, proxy: { "/api": api } },
  preview: { port: 5173, proxy: { "/api": api } },
  build: { chunkSizeWarningLimit: 900, sourcemap: sentryToken ? "hidden" : false },
  test: { include: ["src/**/*.test.{ts,tsx}", "vite/**/*.test.ts"], environment: "node", setupFiles: ["src/shared/testing/setup.ts"] },
});
