import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";
import { apiUrlFromEnv, repoRoot, siteUrlFromEnv } from "./repo-root.ts";

const VIRTUAL = "virtual:repo-data";
const RESOLVED = "\0" + VIRTUAL;

const readJson = (file: string): unknown => JSON.parse(readFileSync(file, "utf8"));

/**
 * Every problems/<id>/ folder that has a problem.json, as raw files. `plan` is reduction.totum.py, the
 * plan that breaks the problem into pieces (docs/reductions.md), or null when it has none.
 */
function readProblemFiles(root: string) {
  const dir = path.join(root, "problems");
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(path.join(dir, entry.name, "problem.json")))
    .map((entry) => ({
      id: entry.name,
      meta: readJson(path.join(dir, entry.name, "problem.json")) as Record<string, unknown>,
      program: readFileSync(path.join(dir, entry.name, "problem.totum.py"), "utf8"),
      statement: readFileSync(path.join(dir, entry.name, "statement.txt"), "utf8"),
      plan: existsSync(path.join(dir, entry.name, "reduction.totum.py"))
        ? readFileSync(path.join(dir, entry.name, "reduction.totum.py"), "utf8")
        : null,
    }));
}

/**
 * The PyPI release of totum that is the pinned commit, e.g. "0.4.0" (verifier/totum-version.txt). test.yml
 * checks that the pin is the tag v<version>, so `pip install totum==<version>` gets the judges' code.
 */
function readTotumVersion(root: string): string {
  const version = readFileSync(path.join(root, "verifier/totum-version.txt"), "utf8").trim();
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`verifier/totum-version.txt is not a version: ${version}`);
  return version;
}

/**
 * The repo's content for the site, read in Node when the site is built and handed to the browser as the
 * module `virtual:repo-data`: problems/, data/clean/ and verifier/totum-version.txt.
 * Also defines __SITE_URL__ (from SITE_URL) and __API_URL__ (from API_URL). Nothing in the browser reads a file.
 */
export function repoData(): Plugin {
  const root = repoRoot();
  const clean = (name: string) => readJson(path.join(root, "data/clean", name));
  const files = [
    ...["answer-intake", "grand-bounties", "human-problems", "totum-world-gaps", "upcoming-problems", "wikipedia-being-stated"].map(
      (name) => path.join(root, "data/clean", `${name}.json`),
    ),
    path.join(root, "verifier/totum-version.txt"),
  ];
  return {
    name: "pol:repo-data",
    config: () => ({ define: { __SITE_URL__: JSON.stringify(siteUrlFromEnv()), __API_URL__: JSON.stringify(apiUrlFromEnv()) } }),
    resolveId: (id) => (id === VIRTUAL ? RESOLVED : undefined),
    load(id) {
      if (id !== RESOLVED) return undefined;
      files.forEach((file) => this.addWatchFile(file));
      const data = {
        problems: readProblemFiles(root),
        intake: clean("answer-intake.json"),
        gaps: clean("totum-world-gaps.json"),
        human: clean("human-problems.json"),
        ingested: clean("wikipedia-being-stated.json"),
        upcoming: clean("upcoming-problems.json"),
        grand: clean("grand-bounties.json"),
        totumVersion: readTotumVersion(root),
      };
      return Object.entries(data)
        .map(([name, value]) => `export const ${name} = ${JSON.stringify(value)};`)
        .join("\n");
    },
  };
}
