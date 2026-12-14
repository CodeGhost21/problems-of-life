import { gaps, human, ingested, problems as problemFiles, totumVersion, upcoming } from "virtual:repo-data";
import type { Kind, Problem, Reduction, Topic, UpcomingProblem } from "../types";

// The repo's files (problems/, data/clean/, verifier/totum-version.txt) arrive as the build-time module
// virtual:repo-data (web/vite/repo-data.ts). Nothing here reads a file in the browser.

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const textOrNull = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : null);

function readReduction(value: unknown): Reduction | null {
  if (!value || typeof value !== "object") return null;
  const { by, pr, at } = value as Record<string, unknown>;
  if (typeof by !== "string" || !by) return null;
  return { by, pr: typeof pr === "number" ? pr : null, at: typeof at === "string" ? at : null };
}

function readProblem({ id, meta, program, statement, plan }: (typeof problemFiles)[number]): Problem {
  return {
    id,
    title: text(meta.title),
    topic: text(meta.topic) as Topic,
    kind: (textOrNull(meta.kind) ?? "problem") as Kind,
    // ponytail: open while a sorry(...) is left in the merged file, proved once an answer removes it.
    // Refuted needs the judge's verdicts; read them from GitHub when refutations are supported.
    status: /\bsorry\(/.test(program) ? "open" : "proved",
    theorem: text(meta.theorem),
    proves: text(meta.proves),
    doesNotProve: text(meta.doesNotProve),
    source: text(meta.source),
    statement: statement.trimEnd(),
    program: program.trimEnd(),
    parent: textOrNull(meta.parent),
    gap: textOrNull(meta.gap),
    plan: plan ? plan.trimEnd() : null,
    reduction: readReduction(meta.reduction),
    children: [],
    pieces: { total: 0, proved: 0 },
  };
}

/** Link each piece to its parent: a parent that is not listed leaves the piece standing on its own. */
export function linkPieces(problems: Problem[]): Problem[] {
  const byId = new Map(problems.map((problem) => [problem.id, { ...problem, children: [] as string[] }]));
  for (const problem of byId.values()) {
    const parent = problem.parent ? byId.get(problem.parent) : undefined;
    if (!parent || parent.id === problem.id) {
      problem.parent = null;
      continue;
    }
    parent.children.push(problem.id);
  }
  for (const problem of byId.values()) {
    // In the order their gaps come in the plan, so the list reads like the plan; ids break ties.
    const at = (id: string) => {
      const gap = byId.get(id)!.gap;
      const found = gap && problem.plan ? problem.plan.indexOf(gap) : -1;
      return found < 0 ? Number.MAX_SAFE_INTEGER : found;
    };
    problem.children.sort((a, b) => at(a) - at(b) || a.localeCompare(b));
    const pieces = problem.children.map((id) => byId.get(id)!);
    problem.pieces = { total: pieces.length, proved: pieces.filter((piece) => piece.status === "proved").length };
  }
  return [...byId.values()];
}

let listed: Problem[] | undefined;

/** Every listed problem, real problems before pipeline tests. */
export function getProblems(): Problem[] {
  listed ??= linkPieces(problemFiles.map(readProblem)).sort(
    (a, b) => Number(a.kind === "pipeline-test") - Number(b.kind === "pipeline-test") || a.title.localeCompare(b.title),
  );
  // A copy, so a caller that sorts its list does not reorder everyone else's.
  return listed.slice();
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
 * that writing its totum statement is a day's work and not a research programme.
 */
export function getHumanProblems(): UpcomingProblem[] {
  return (human.problems as UpcomingProblem[]).map((problem) => ({
    ...problem,
    summary: problem.goal ?? problem.summary,
    waitingOn: "One claim, stated in totum for every case, with unknowns, and a reference proof.",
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
  // Ours first, then the gaps totum names in its own map, then the Wikipedia lists. The middle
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

/**
 * The PyPI release of totum the judges run, e.g. "0.4.0" (verifier/totum-version.txt). test.yml checks it is
 * the pinned commit (verifier/totum.txt), so the guide and the Action never disagree.
 */
export function getTotumVersion(): string {
  return totumVersion;
}

/** The totum install line: the PyPI release the judges run. */
export function getTotumInstall(): string {
  return `pip install totum==${totumVersion}`;
}

/** The commands that check an answer locally, the same ones the Action runs. */
export function answerCommands(id: string) {
  return {
    install: getTotumInstall(),
    check: `totum --no-sorry --proofs proofs.json problems/${id}/problem.totum.py`,
    certificate: "python -m totum.certificates proofs.json",
  };
}
