// Run with `npm run check`. Fails loudly if the files in data/clean/ are not what the site and the API
// expect. Listed problems live in the API's database, not in this repository, so nothing here reads them.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = process.env.POL_REPO_ROOT ?? path.resolve(import.meta.dirname, "../..");

// Grand bounties (data/clean/grand-bounties.json) name only problems that are listed or being stated, once
// each. The site reads the file through the API (GET /api/catalog/site), so a bad id would show as a gap.
const clean = (name: string) => JSON.parse(readFileSync(path.join(root, "data/clean", name), "utf8")) as { problems?: { id: string }[]; databaseProblems?: string[]; bounties?: { id: string; pieces: string[]; doesNotShow: string }[] };
const known = new Set<string>();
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

console.log(`data checks: ok (${human.problems.length} human problems)`);
