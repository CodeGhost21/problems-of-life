// Run with `npm run check`. Fails loudly if a problem folder, or a reduction, is not what the site, the
// API and the judges expect (docs/reductions.md). Reads problems/ under the repo root (POL_REPO_ROOT).
// Listed problems now live in the API's database, so problems/ is normally absent: that is no problems.
// It does not run totum: verifier/check_reduction.py does that, with the pinned install.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.env.POL_REPO_ROOT ?? path.resolve(import.meta.dirname, "../..");
const dir = path.join(root, "problems");
const id = /^[a-z0-9][a-z0-9-]{0,62}$/;
const topics = ["physics", "chemistry", "astronomy", "quantum"];

type Meta = Record<string, unknown>;
const folders = existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory()) : [];
const problems = new Map<string, Meta>();

for (const folder of folders) {
  const at = (file: string) => path.join(dir, folder.name, file);
  const where = `problems/${folder.name}`;
  assert.match(folder.name, id, `${where}: the folder name is not a problem id`);
  for (const file of ["problem.json", "problem.totum.py", "statement.txt"]) {
    assert.ok(existsSync(at(file)), `${where}: ${file} is missing`);
  }
  const meta = JSON.parse(readFileSync(at("problem.json"), "utf8")) as Meta;
  for (const key of ["title", "topic", "theorem", "proves", "doesNotProve", "source"]) {
    assert.equal(typeof meta[key], "string", `${where}/problem.json: "${key}" must be text`);
  }
  assert.ok(topics.includes(meta.topic as string), `${where}/problem.json: unknown topic "${String(meta.topic)}"`);
  problems.set(folder.name, meta);
}

// Reductions. A piece names its parent and the exact gap it fills; the parent holds the plan, and says
// who wrote it. Every sorry(...) in the plan is filled by exactly one piece, and every piece by a sorry.
const sorries = (plan: string): string[] =>
  [...plan.matchAll(/\bsorry\(\s*(["'])((?:\\.|(?!\1).)*)\1\s*\)/g)].map((m) => m[2].replace(/\\(.)/g, "$1"));

const children = new Map<string, { id: string; gap: string }[]>();
for (const [child, meta] of problems) {
  if (meta.parent === undefined && meta.gap === undefined) continue;
  const where = `problems/${child}/problem.json`;
  assert.equal(typeof meta.parent, "string", `${where}: a piece needs "parent"`);
  assert.equal(typeof meta.gap, "string", `${where}: a piece needs "gap", the sorry text it fills`);
  const parent = meta.parent as string;
  assert.notEqual(parent, child, `${where}: a problem cannot be a piece of itself`);
  assert.ok(problems.has(parent), `${where}: its parent "${parent}" is not listed`);
  children.set(parent, [...(children.get(parent) ?? []), { id: child, gap: meta.gap as string }]);
}

for (const [parent, meta] of problems) {
  const where = `problems/${parent}`;
  const planFile = path.join(dir, parent, "reduction.totum.py");
  const pieces = children.get(parent) ?? [];
  if (!existsSync(planFile)) {
    assert.equal(pieces.length, 0, `${where}: has pieces (${pieces.map((p) => p.id).join(", ")}) but no reduction.totum.py`);
    assert.equal(meta.reduction, undefined, `${where}/problem.json: "reduction" without a reduction.totum.py`);
    continue;
  }
  const reduction = meta.reduction as Meta | undefined;
  assert.ok(reduction && typeof reduction.by === "string" && reduction.by, `${where}/problem.json: a plan needs "reduction": {"by": "<github handle>"}`);
  const plan = readFileSync(planFile, "utf8");
  assert.ok(new RegExp(`def ${meta.theorem as string}\\(`).test(plan), `${where}/reduction.totum.py: does not define the problem's theorem ${String(meta.theorem)}`);
  const gaps = sorries(plan);
  assert.ok(gaps.length > 0, `${where}/reduction.totum.py: a plan with no sorry(...) breaks nothing down`);
  assert.equal(new Set(gaps).size, gaps.length, `${where}/reduction.totum.py: two gaps have the same text`);
  assert.deepEqual(
    [...pieces.map((p) => p.gap)].sort(),
    [...gaps].sort(),
    `${where}: the plan's gaps and its pieces' "gap" fields must match one for one`,
  );
}

// A piece can be broken down again, to any depth, but parents never go round in a loop.
for (const start of problems.keys()) {
  const seen = new Set<string>();
  for (let at: string | undefined = start; at; at = problems.get(at)?.parent as string | undefined) {
    assert.ok(!seen.has(at), `problems/${start}: its parents go round in a loop`);
    seen.add(at);
  }
}

// Grand bounties (data/clean/grand-bounties.json) name only problems that are listed or being stated, once
// each. The site reads the file through the API (GET /api/catalog/site), so a bad id would show as a gap.
const clean = (name: string) => JSON.parse(readFileSync(path.join(root, "data/clean", name), "utf8")) as { problems?: { id: string }[]; databaseProblems?: string[]; bounties?: { id: string; pieces: string[]; doesNotShow: string }[] };
const known = new Set(problems.keys());
for (const name of ["upcoming-problems", "human-problems", "totum-world-gaps", "wikipedia-being-stated"]) {
  for (const entry of clean(`${name}.json`).problems ?? []) known.add(entry.id);
}
const bountyData = clean("grand-bounties.json");
// Database-owned official programs have no problem files in this repository. Declare their ids
// explicitly so local checks still catch accidental unknown references and malformed ids.
const databaseProblems = bountyData.databaseProblems ?? [];
assert.equal(new Set(databaseProblems).size, databaseProblems.length, "duplicate database problem id");
assert.ok(databaseProblems.every((id) => /^[a-z0-9][a-z0-9-]{0,62}$/.test(id)), "invalid database problem id");
for (const id of databaseProblems) known.add(id);
const bounties = bountyData.bounties ?? [];
assert.equal(new Set(bounties.map((b) => b.id)).size, bounties.length, "data/clean/grand-bounties.json: two bounties have the same id");
for (const bounty of bounties) {
  assert.deepEqual(bounty.pieces.filter((id) => !known.has(id)), [], `grand bounty ${bounty.id}: pieces that are neither listed nor being stated`);
  assert.ok(bounty.doesNotShow.length > 0, `grand bounty ${bounty.id}: "doesNotShow" is empty`);
}

// The hand-written problems carry an effort and a reach, both from the lists the file itself defines,
// and a reach that cites a figure has to carry a source to cite it from.
const human = JSON.parse(readFileSync(path.join(root, "data/clean/human-problems.json"), "utf8")) as {
  efforts: Record<string, string>;
  reaches: Record<string, string>;
  problems: { id: string; effort?: string; reach?: string; reachNote?: string; sources?: unknown[]; claim?: string; doesNotProve?: string; playful?: boolean; matters?: string; lever?: string; explanatory?: boolean }[];
};
const efforts = Object.keys(human.efforts);
const reaches = Object.keys(human.reaches);
assert.ok(efforts.length > 0 && reaches.length > 0, "data/clean/human-problems.json: efforts and reaches must be defined");
for (const entry of human.problems) {
  const where = `human problem ${entry.id}`;
  assert.ok(entry.effort && efforts.includes(entry.effort), `${where}: effort must be one of ${efforts.join(", ")}`);
  assert.ok(entry.reach && reaches.includes(entry.reach), `${where}: reach must be one of ${reaches.join(", ")}`);
  // A band with a figure on it has to say where the figure came from.
  if (entry.reachNote) assert.ok((entry.sources ?? []).length > 0, `${where}: reachNote cites a figure but the entry has no source`);
  // Every one of them is shown only as the claim under it, and every claim says where it stops.
  assert.ok((entry.claim ?? "").length > 0, `${where}: no claim`);
  assert.ok((entry.doesNotProve ?? "").length > 0, `${where}: no "does not prove"`);
  // A playful problem still has to say why it is worth anyone's time, or it is only a joke.
  if (entry.playful) assert.ok((entry.matters ?? "").length > 40, `${where}: playful, but says nothing about why it matters`);
  // Every problem answers one question: if it were proved, what decision changes, and whose? An entry
  // that cannot name one says so rather than implying it. Knowing a number does not move what money
  // and infrastructure decide, and the list is worth less if it pretends otherwise.
  assert.ok(
    Boolean(entry.lever) !== Boolean(entry.explanatory),
    `${where}: needs either a "lever" (the decision an answer changes) or "explanatory": true, and not both`,
  );
}

// The gap reader itself.
assert.deepEqual(sorries(`a() and sorry("one piece") and sorry('it\\'s two')`), ["one piece", "it's two"]);

console.log(`problem checks: ok (${problems.size} problems, ${children.size} reductions, ${human.problems.length} human problems)`);
