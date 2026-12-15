import { readFileSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";

const webRoot = path.resolve(import.meta.dirname, "..");
export const manifestSource = path.join(webRoot, "src", "shared", "graphql", "generated", "persisted-queries.json");
export const manifestTarget = "graphql/persisted-queries.json";

/**
 * Writes the site's persisted GraphQL queries to dist/graphql/persisted-queries.json, {"<sha256>": "<text>"}.
 * The server loads that file from its web dir and, in production, answers only those ids. The file is made
 * by `npm run codegen` (scripts/graphql-codegen.ts); `npm run check` fails when it is stale.
 */
export function persistedQueries(): Plugin {
  return {
    name: "pol-persisted-queries",
    apply: "build",
    generateBundle() {
      const manifest = JSON.parse(readFileSync(manifestSource, "utf8")) as Record<string, string>;
      this.emitFile({ type: "asset", fileName: manifestTarget, source: JSON.stringify(manifest) });
    },
  };
}
