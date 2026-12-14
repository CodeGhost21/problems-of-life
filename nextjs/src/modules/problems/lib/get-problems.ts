import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { repoRoot } from "@/shared/repo-root";
import type { Kind, Problem, Topic, UpcomingProblem } from "../types";

// Synchronous reads of repo files: Next prerenders them into static pages (no request data).
const root = path.join(repoRoot(), "problems");
// data/clean/ sits at the repo root, outside nextjs/, because the workflows read it too.
const clean = (name: string) => JSON.parse(readFileSync(path.join(repoRoot(), "data/clean", name), "utf8"));
const gaps = clean("litmas-world-gaps.json");
const human = clean("human-problems.json");
const ingested = clean("wikipedia-being-stated.json");
const upcoming = clean("upcoming-problems.json");
const read = (id: string, file: string) => readFileSync(path.join(root, id, file), "utf8");

function readProblem(id: string): Problem {
  const meta = JSON.parse(read(id, "problem.json")) as Record<string, string>;
  const program = read(id, "problem.chem.py");
  return {
    id,
    title: meta.title,
    topic: meta.topic as Topic,
    kind: (meta.kind ?? "problem") as Kind,
    // ponytail: open while a sorry(...) is left in the merged file, proved once an answer removes it.
    // Refuted needs the judge's verdicts; read them from GitHub when refutations are supported.
    status: /\bsorry\(/.test(program) ? "open" : "proved",
    theorem: meta.theorem,
    proves: meta.proves,
    doesNotProve: meta.doesNotProve,
    source: meta.source,
    statement: read(id, "statement.txt").trimEnd(),
    program: program.trimEnd(),
  };
}

/** Every listed problem, real problems before pipeline tests. */
export function getProblems(): Problem[] {
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(path.join(root, entry.name, "problem.json")))
    .map((entry) => readProblem(entry.name))
    .sort((a, b) => Number(a.kind === "pipeline-test") - Number(b.kind === "pipeline-test") || a.title.localeCompare(b.title));
}

export function getProblem(id: string): Problem | undefined {
  return getProblems().find((problem) => problem.id === id);
}

/**
 * Problems being stated: the ones we wrote first, then the ones read off Wikipedia's lists of
 * unsolved problems by scripts/ingest-wikipedia.ts. None of them can be answered yet, so the page
 * must keep showing them apart from the problems in problems/.
 */
/**
 * The hand-written ones: a problem a person actually has, shown only as the chemistry or physics
 * claim underneath it. They are listed apart from the rest, because each is already narrow enough
 * that writing its litmas statement is a day's work and not a research programme.
 */
export function getHumanProblems(): UpcomingProblem[] {
  return (human.problems as UpcomingProblem[]).map((problem) => ({
    ...problem,
    summary: problem.goal ?? problem.summary,
    waitingOn: "One claim, stated in litmas for every case, with unknowns, and a reference proof.",
    link: problem.sources?.[0]?.url ?? "",
    field: "Worth solving",
    source: "Written by us",
    detail: problem.claim,
  }));
}

export function getUpcomingProblems(): UpcomingProblem[] {
  const ours = upcoming.problems as UpcomingProblem[];
  const seen = new Set(ours.map((problem) => problem.id));
  const keep = (list: UpcomingProblem[]) =>
    list.filter((problem) => !seen.has(problem.id) && seen.add(problem.id) !== undefined);
  // Ours first, then the gaps litmas names in its own map, then the Wikipedia lists. The middle
  // group is the closest to being listable: each gap already names the programs it would build on.
  return [...ours, ...keep(getHumanProblems()), ...keep(gaps.problems as UpcomingProblem[]), ...keep(ingested.problems as UpcomingProblem[])];
}

/** One problem being stated, by id. Used by its page, which shares the listed problems' route. */
export function getUpcomingProblem(id: string): UpcomingProblem | undefined {
  return getUpcomingProblems().find((problem) => problem.id === id);
}

/** How the read-in problems have to be credited. Shown wherever they are listed. */
export const ingestedCredit = {
  attribution: `${gaps.attribution} ${ingested.attribution}`,
  license: ingested.license,
  fetched: ingested.fetched,
};

/** The litmas install line, read from the workflow so the guide and the Action never disagree. */
export function getLitmasInstall(): string {
  const workflow = readFileSync(path.join(repoRoot(), ".github/workflows/check-answer.yml"), "utf8");
  const spec = workflow.match(/^\s*LITMAS:\s*(\S+)\s*$/m)?.[1];
  if (!spec) throw new Error("LITMAS not found in .github/workflows/check-answer.yml");
  return `pip install "${spec}"`;
}

/** The commands that check an answer locally, the same ones the Action runs. */
export function answerCommands(id: string) {
  return {
    install: getLitmasInstall(),
    check: `chemlean --no-sorry --proofs proofs.json problems/${id}/problem.chem.py`,
    certificate: "python -m chemlean.certificates proofs.json",
  };
}
