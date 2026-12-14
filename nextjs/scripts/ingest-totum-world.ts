// Read the open problems out of totum's own map of the world.
//
//   node scripts/ingest-totum-world.ts            # writes data/raw/ and data/clean/
//   node scripts/ingest-totum-world.ts --dry-run  # prints the counts and writes nothing
//
// docs/specs/world.md in totum (called litmas until 2026-12-14) lists every program in the library,
// what it claims, and where it stops working. It then names, in plain words, what the library does
// NOT have: "What is still missing" (known to science, not here yet) and "What nobody knows" (not
// even defined). Those are open problems in exactly the domain the verifier covers, which the
// Wikipedia lists are not: each one names the programs it would have to sit beside, so the claim to
// state is much closer at hand.
//
// The file is read at a pinned commit, the way lefttosolve.com pins formal-conjectures, so the same
// run gives the same list and a reader can check what we read.
//
// What comes out is still NOT answerable. These are prose gaps, not claims stated for every case.
// They are listed as "being stated", and the site must never show them as problems to answer.

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Topic } from "../src/modules/problems/types.ts";

const REPO = "tinyhumansai/totum";
// Pinned on purpose. Raise it when the map moves, and re-run.
const COMMIT = "e7eb8693bd188aa62d8f6a8b4c0340e8b0e71703";
const MAP = `https://raw.githubusercontent.com/${REPO}/${COMMIT}/docs/specs/world.md`;
const HUMAN = `https://github.com/${REPO}/blob/${COMMIT}/docs/specs/world.md`;
const LICENSE = "GPL-3.0-only";

/** Which of our four topics each section of the map belongs to. */
const sectionTopic: Record<string, Topic> = {
  Foundations: "physics",
  Particles: "physics",
  Quantum: "quantum",
  "Quantum information": "quantum",
  Nuclei: "physics",
  Atoms: "quantum",
  Chemistry: "chemistry",
  "Matter in bulk": "physics",
  Fields: "physics",
  Motion: "physics",
  Astronomy: "astronomy",
  "The cosmos": "astronomy",
  Experiments: "physics",
};

/**
 * The topic of each gap, by the words it opens with. The map writes them as prose, not by section,
 * so this is read once by a person and kept here rather than guessed at by a rule.
 */
const gapTopic: Record<string, Topic> = {
  "Quantum fields in general": "quantum",
  "Larger molecules": "chemistry",
  "Many atoms that sway together": "chemistry",
  "Nuclear forces": "physics",
  Magnets: "physics",
  "Everyday mechanics": "physics",
  "Heat that flows": "physics",
  "Chemistry in water and on surfaces": "chemistry",
  "Organic reactions": "chemistry",
  "Quantum computers that make mistakes": "quantum",
  "Matter in bulk": "physics",
  "Fluids with depth": "physics",
  "Slow noise": "physics",
  "The early universe": "astronomy",
  "Giants, and how stars die": "astronomy",
  "How planets form and change": "astronomy",
  "Matter of neutron stars": "astronomy",
  "Strong gravity in motion": "astronomy",
  "Dark matter": "astronomy",
  "Dark energy": "astronomy",
  "Quantum gravity": "quantum",
  Measurement: "quantum",
  "More matter than antimatter": "astronomy",
  "Neutrino masses": "physics",
};

export interface Program {
  name: string;
  domain: string;
  topic: Topic;
  things: string;
  laws: string;
  holdsWhen: string;
  deeperTheory: string;
  status: string;
}

export interface Gap {
  id: string;
  title: string;
  topic: Topic;
  summary: string;
  detail: string;
  waitingOn: string;
  link: string;
  field: string;
  source: string;
  license: string;
  sourceUrl: string;
  revision: string;
  /** Library programs this gap names or sits beside. The claim to state will build on these. */
  programs: string[];
  articles: { title: string; url: string }[];
}

const slug = (text: string): string =>
  text
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 62);

/** Markdown emphasis and links to plain text. */
const plain = (text: string): string =>
  text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\*\*/g, "")
    .replace(/`/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** Every program row, section by section. The section is the domain. */
function readPrograms(map: string): Program[] {
  const out: Program[] = [];
  let domain = "";
  for (const line of map.split("\n")) {
    const heading = /^## +(.+?)\s*$/.exec(line);
    if (heading) {
      domain = heading[1];
      continue;
    }
    const topic = sectionTopic[domain];
    if (!topic || !line.startsWith("|")) continue;
    const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
    if (cells.length < 6 || cells[0] === "Program" || cells[0].startsWith("---")) continue;
    const name = plain(cells[0]);
    if (!name) continue;
    out.push({
      name,
      domain,
      topic,
      things: plain(cells[1]),
      laws: plain(cells[2]),
      holdsWhen: plain(cells[3]),
      deeperTheory: plain(cells[4]),
      status: plain(cells[5]),
    });
  }
  return out;
}

/** The bullets of one "## " section, each starting "- **Name.** rest" or "- **Name:** rest". */
function readBullets(map: string, section: string): { title: string; body: string }[] {
  const start = map.indexOf(`## ${section}`);
  if (start < 0) throw new Error(`${section}: not in the map`);
  const after = map.indexOf("\n## ", start + 1);
  const block = map.slice(start, after < 0 ? undefined : after);

  const out: { title: string; body: string }[] = [];
  let current: string | null = null;
  for (const line of block.split("\n")) {
    const bullet = /^- +\*\*(.+?)[.:]?\*\*:? *(.*)$/.exec(line);
    if (bullet) {
      out.push({ title: plain(bullet[1]), body: plain(bullet[2]) });
      current = bullet[1];
      continue;
    }
    // A bullet runs on over several indented lines.
    if (current && /^ {2,}\S/.test(line) && out.length > 0) {
      out[out.length - 1].body = plain(`${out[out.length - 1].body} ${line}`);
      continue;
    }
    if (/^\S/.test(line)) current = null;
  }
  return out;
}

function toGap(
  entry: { title: string; body: string },
  kind: "missing" | "unknown",
  programs: Program[],
): Gap | null {
  const topic = gapTopic[entry.title];
  if (!topic) {
    console.warn(`no topic for gap: ${entry.title}`);
    return null;
  }
  // Which library programs the gap names outright, so a reader can see what it would build on.
  const named = programs
    .filter((program) => new RegExp(`\\b${program.name.replace(/_/g, "[ _]")}\\b`, "i").test(entry.body))
    .map((program) => program.name);
  // Failing that, the programs of the same topic are the nearest neighbours.
  const neighbours = named.length > 0 ? named : programs.filter((p) => p.topic === topic).slice(0, 6).map((p) => p.name);

  const field = kind === "missing" ? "What is still missing" : "What nobody knows";
  return {
    // Ids keep totum's old name, litmas: each is a page URL, live since 2026-12-14.
    id: slug(`litmas ${entry.title}`),
    title: entry.title,
    topic,
    summary: entry.body,
    detail: `${entry.title}. ${entry.body}`,
    waitingOn:
      kind === "missing"
        ? "One claim out of this gap, stated in totum for every case, with unknowns, and a reference proof."
        : "A theory first. The library does not define this, and does not guess, so there is no claim to state yet.",
    link: `${HUMAN}#${slug(field)}`,
    field,
    source: "totum: the map of the world",
    license: LICENSE,
    sourceUrl: HUMAN,
    revision: COMMIT.slice(0, 7),
    programs: neighbours,
    articles: neighbours.slice(0, 8).map((name) => ({
      title: name,
      url: `https://github.com/${REPO}/blob/${COMMIT}/src/lib`,
    })),
  };
}

async function main(): Promise<number> {
  const dryRun = process.argv.includes("--dry-run");
  const root = path.join(import.meta.dirname, "../..");
  const today = new Date().toISOString().slice(0, 10);

  const response = await fetch(MAP, { headers: { accept: "text/plain" } });
  if (!response.ok) throw new Error(`world.md: HTTP ${response.status}`);
  const map = await response.text();

  const programs = readPrograms(map);
  const missing = readBullets(map, "What is still missing").map((e) => toGap(e, "missing", programs));
  const unknown = readBullets(map, "What nobody knows").map((e) => toGap(e, "unknown", programs));
  const gaps = [...missing, ...unknown].filter((gap): gap is Gap => gap !== null);

  const byDomain = [...new Set(programs.map((p) => p.domain))].map(
    (domain) => `${domain}: ${programs.filter((p) => p.domain === domain).length}`,
  );
  console.log(`${programs.length} programs across ${byDomain.length} domains`);
  console.log(`  ${byDomain.join(", ")}`);
  console.log(`${gaps.length} gaps (${missing.filter(Boolean).length} missing, ${unknown.filter(Boolean).length} nobody knows)`);

  if (!dryRun) {
    mkdirSync(path.join(root, "data/raw"), { recursive: true });
    writeFileSync(path.join(root, "data/raw", `${today}-totum-world-map.md`), map);
    mkdirSync(path.join(root, "data/clean"), { recursive: true });
    writeFileSync(
      path.join(root, "data/clean", "totum-world-gaps.json"),
      JSON.stringify(
        {
          note: "Generated by scripts/ingest-totum-world.ts. Do not edit by hand; run the script again.",
          fetched: today,
          repo: REPO,
          commit: COMMIT,
          license: LICENSE,
          attribution: "Read from totum's map of the world (docs/specs/world.md), GPL-3.0-only, at the commit named here.",
          programs,
          problems: gaps,
        },
        null,
        2,
      ) + "\n",
    );
    console.log("written to data/clean/totum-world-gaps.json");
  }
  return gaps.length > 0 ? 0 : 1;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
