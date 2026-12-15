import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as operations from "../src/shared/graphql/generated/operations";
import { manifestSource } from "./persisted-queries";

const sha256 = (text: string) => createHash("sha256").update(text, "utf8").digest("hex");
const manifest = JSON.parse(readFileSync(manifestSource, "utf8")) as Record<string, string>;
const documents = Object.entries(operations).filter(([name]) => name.endsWith("Document")) as [string, { id: string; name: string }][];

describe("the persisted-query manifest", () => {
  it("keys every query by the SHA-256 of its exact text", () => {
    expect(Object.keys(manifest).length).toBeGreaterThan(0);
    for (const [id, text] of Object.entries(manifest)) expect(sha256(text)).toBe(id);
  });

  it("holds every operation the site sends, and nothing else", () => {
    expect(new Set(documents.map(([, op]) => op.id))).toEqual(new Set(Object.keys(manifest)));
    for (const [constant, op] of documents) {
      expect(constant).toBe(`${op.name}Document`);
      expect(manifest[op.id]).toMatch(new RegExp(`^query ${op.name}\\b`));
    }
  });

  // In its own process: graphql-js refuses a schema built by another copy of itself, and vitest loads two.
  it("matches the .graphql files as they are now", () => {
    const web = path.resolve(import.meta.dirname, "..");
    expect(() => execFileSync(process.execPath, ["scripts/graphql-codegen.ts", "--check"], { cwd: web, stdio: "pipe" })).not.toThrow();
  });
});
