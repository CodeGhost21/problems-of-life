import "server-only";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { Limits, ProblemKind } from "@/shared/server/db/collections";
import { log } from "@/shared/server/log";

// The problems answers can be sent to, read from problems/<id>/ on disk (the same files the site and
// the judges use). Re-read at most once a minute, so a deploy that adds a problem needs no restart.

export interface CatalogProblem {
  id: string;
  title: string;
  kind: ProblemKind;
  theorem: string;
  /** statement.txt normalised as verifier/judge.py's normal() does. */
  statement: string;
  statementSha256: string;
  limits: Limits;
  /** True while problem.chem.py on main still has its sorry(...): the pull-request flow has not solved it. */
  openInRepo: boolean;
}

export const DEFAULT_LIMITS: Limits = { cpuSeconds: 300, wallSeconds: 900, memoryMb: 2048, proofsBytes: 5_000_000, logBytes: 1_000_000 };
const MAX = { cpuSeconds: 1500, memoryMb: 4096 };

// POL_REPO_ROOT lets tests point at a temporary tree; the server always runs from the repo root.
const repoRoot = () => process.env.POL_REPO_ROOT ?? process.cwd();
const root = () => path.join(repoRoot(), "problems");
const ID = /^[a-z0-9][a-z0-9-]{0,62}$/;

/**
 * Python's `"\n".join(line.rstrip() for line in text.strip().splitlines())`, from verifier/judge.py.
 * Statements are plain ASCII text, where the two agree exactly.
 */
export function normalStatement(text: string): string {
  return text
    .trim()
    .split(/\r\n|\r|\n/)
    .map((line) => line.trimEnd())
    .join("\n");
}

export function statementSha256(text: string): string {
  return createHash("sha256").update(normalStatement(text), "utf8").digest("hex");
}

function limitsFrom(raw: unknown): Limits {
  const given = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof Limits, unknown>>;
  const pick = (key: keyof Limits, max: number) => {
    const value = Number(given[key]);
    return Number.isInteger(value) && value > 0 ? Math.min(value, max) : DEFAULT_LIMITS[key];
  };
  const cpuSeconds = pick("cpuSeconds", MAX.cpuSeconds);
  return {
    cpuSeconds,
    wallSeconds: Math.min(pick("wallSeconds", cpuSeconds * 3), cpuSeconds * 3),
    memoryMb: pick("memoryMb", MAX.memoryMb),
    proofsBytes: DEFAULT_LIMITS.proofsBytes,
    logBytes: DEFAULT_LIMITS.logBytes,
  };
}

/** One problem folder, or undefined when it is incomplete or broken (logged; the others still load). */
function readProblem(id: string): CatalogProblem | undefined {
  try {
    return readProblemFolder(id);
  } catch (error) {
    log.error("problem folder skipped: it cannot be read", { problem: id, error });
    return undefined;
  }
}

function readProblemFolder(id: string): CatalogProblem | undefined {
  const folder = path.join(root(), id);
  const file = (name: string) => path.join(folder, name);
  if (!existsSync(file("problem.json")) || !existsSync(file("statement.txt")) || !existsSync(file("problem.chem.py"))) return undefined;
  const meta = JSON.parse(readFileSync(file("problem.json"), "utf8")) as Record<string, unknown>;
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) throw new Error("problem.json is not an object");
  const statementText = readFileSync(file("statement.txt"), "utf8");
  const statement = normalStatement(statementText);
  if (!statement || typeof meta.theorem !== "string") return undefined;
  return {
    id,
    title: typeof meta.title === "string" ? meta.title : id,
    kind: meta.kind === "pipeline-test" ? "pipeline-test" : "problem",
    theorem: meta.theorem,
    statement,
    statementSha256: createHash("sha256").update(statement, "utf8").digest("hex"),
    limits: limitsFrom(meta.limits),
    openInRepo: /\bsorry\(/.test(readFileSync(file("problem.chem.py"), "utf8")),
  };
}

let cache: { at: number; stamp: string; problems: Map<string, CatalogProblem> } | undefined;

function stampOfTree(): string {
  if (!existsSync(root())) return "";
  return readdirSync(root(), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && ID.test(entry.name))
    .map((entry) => {
      const folder = path.join(root(), entry.name);
      const times = ["problem.json", "statement.txt", "problem.chem.py"].map((f) => {
        try {
          return statSync(path.join(folder, f)).mtimeMs;
        } catch {
          return 0;
        }
      });
      return `${entry.name}:${times.join(",")}`;
    })
    .join("|");
}

export function catalog(): Map<string, CatalogProblem> {
  const now = Date.now();
  if (cache && now - cache.at < 60_000) return cache.problems;
  const stamp = stampOfTree();
  if (cache && cache.stamp === stamp) {
    cache.at = now;
    return cache.problems;
  }
  const problems = new Map<string, CatalogProblem>();
  for (const id of stamp ? stamp.split("|").map((s) => s.split(":")[0]) : []) {
    const problem = readProblem(id);
    if (problem) problems.set(id, problem);
  }
  cache = { at: now, stamp, problems };
  return problems;
}

export function catalogProblem(id: string): CatalogProblem | undefined {
  return ID.test(id) ? catalog().get(id) : undefined;
}

let litmasSpec: string | undefined;

/** The pinned litmas install spec, verifier/litmas.txt: the runner, the judge and `pol check` all use it. */
export function litmas(): string {
  if (litmasSpec) return litmasSpec;
  const spec = readFileSync(path.join(repoRoot(), "verifier", "litmas.txt"), "utf8").trim();
  if (!/^git\+https:\/\/github\.com\/[\w.-]+\/[\w.-]+@[0-9a-f]{40}$/.test(spec)) throw new Error("verifier/litmas.txt is not a pinned git spec");
  litmasSpec = spec;
  return spec;
}

/** For tests. */
export function resetCatalogForTests(): void {
  cache = undefined;
  litmasSpec = undefined;
}
