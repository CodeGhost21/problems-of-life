// Fetch the open problems of nature that Wikipedia lists, and turn them into the "being stated"
// list the site shows.
//
//   node scripts/ingest-wikipedia.ts            # writes data/raw/ and data/clean/
//   node scripts/ingest-wikipedia.ts --dry-run  # prints the counts and writes nothing
//
// Why Wikipedia and not a scrape of another site: these pages are CC BY-SA 4.0, so they can be
// quoted with attribution, and the MediaWiki API hands over the source text instead of a rendered
// page. The raw API answer is written to data/raw/ untouched and is never edited; everything the
// site reads is derived from it, so a parsing mistake can always be traced back.
//
// What comes out is NOT answerable. These problems are prose, and litmas can only check a claim
// stated for every case with unknowns. They are listed as "being stated", each waiting for a
// formal statement, and the site must never show them as problems an agent can answer.

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { topics, type Topic } from "../src/modules/problems/types.ts";

const AGENT = "problems-of-life-ingest/0.1 (open problem list; https://github.com/tinyhumansai/problems-of-life)";
const LICENSE = "CC BY-SA 4.0";
const WIKI = "https://en.wikipedia.org";

interface Page {
  title: string;
  /** The Wikipedia section each problem sits under, mapped to one of our topics. */
  sections: Record<string, Topic>;
}

// Only the sections that hold problems about nature. Everything left out is either a list of lists,
// a historical note, or a field litmas says nothing about.
const pages: Page[] = [
  {
    title: "List_of_unsolved_problems_in_physics",
    sections: {
      "General physics": "physics",
      "Quantum gravity": "quantum",
      "Quantum physics": "quantum",
      "Quantum computing and quantum information": "quantum",
      "Cosmology and general relativity": "astronomy",
      "Astronomy and astrophysics": "astronomy",
      "High-energy/particle physics": "physics",
      "Nuclear physics": "physics",
      "Fluid dynamics": "physics",
      "Condensed matter physics": "physics",
      "Plasma physics": "physics",
    },
  },
  {
    title: "List_of_unsolved_problems_in_chemistry",
    sections: {
      "Physical chemistry problems": "chemistry",
      "Organic chemistry problems": "chemistry",
      "Inorganic chemistry problems": "chemistry",
      "Analytical chemistry problems": "chemistry",
      "Biochemistry problems": "chemistry",
    },
  },
];

/** Wiki markup to plain text. Templates are dropped whole: none of them carry the question. */
function plain(markup: string): string {
  return markup
    .replace(/<ref[^>]*\/>/g, "")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\{\{[^{}]*\}\}/g, " ")
    .replace(/\{\{[\s\S]*?\}\}/g, " ")
    .replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, "$1")
    .replace(/\[\[([^\]]*)\]\]/g, "$1")
    .replace(/\[(?:https?:)[^\s\]]+ ([^\]]*)\]/g, "$1")
    .replace(/'''?/g, "")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** A bullet that opens with one of these is the question itself, not the name of a subject. */
const QUESTION = /^\s*(what|why|how|can|could|is|are|does|do|did|which|when|where|will|would|if|to what)\b/i;

/** The first sentence, for a bullet that is only a question. Cut on a word, never mid-word. */
function headline(text: string): string {
  const sentence = /^(.{20,150}?[.?!])(?:\s|$)/.exec(text)?.[1] ?? text;
  if (sentence.length <= 150) return sentence;
  return sentence.slice(0, sentence.lastIndexOf(" ", 150)).trimEnd() + "…";
}

const slug = (text: string): string =>
  text
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 62);

export interface BeingStated {
  id: string;
  title: string;
  topic: Topic;
  summary: string;
  waitingOn: string;
  link: string;
  /** The Wikipedia section it was listed under, kept as a second way to narrow the list. */
  field: string;
  source: string;
  license: string;
  /** The whole bullet, untruncated. The summary may be a first sentence; this never is. */
  detail: string;
  /** Every article the bullet links, for further reading on the problem's own page. */
  articles: { title: string; url: string }[];
  /** The list it was read from, and the revision, so a reader can check what we read. */
  sourceUrl: string;
  revision: number;
}

const article = (name: string): { title: string; url: string } => {
  const title = name[0].toUpperCase() + name.slice(1);
  return { title: title.replace(/_/g, " "), url: `${WIKI}/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}` };
};

/**
 * Every article a bullet links, in the order it names them, without repeats. References are cut
 * first: a citation's links are about the source, not the problem.
 */
function articlesIn(body: string): { title: string; url: string }[] {
  const prose = body.replace(/<ref[^>]*\/>/g, "").replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, "");
  const names = [...prose.matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1].trim()).filter(Boolean);
  const unique = [...new Set(names.map((name) => name[0].toUpperCase() + name.slice(1)))];
  return unique.slice(0, 12).map(article);
}

/** Pull one page's bullets apart, section by section. */
function readPage(wikitext: string, page: Page, revision: number): BeingStated[] {
  const out: BeingStated[] = [];
  const seen = new Set<string>();
  let section = "";

  for (const line of wikitext.split("\n")) {
    const heading = /^==+ *([^=]+?) *==+\s*$/.exec(line);
    if (heading) {
      section = heading[1];
      continue;
    }
    const topic = page.sections[section];
    // Only top-level bullets. A "**" line qualifies the one above it, not a problem of its own.
    if (!topic || !/^\* {0,2}[^*:#]/.test(line)) continue;

    const body = line.replace(/^\*\s*/, "");
    const text = plain(body);
    if (text.length < 25) continue;

    // Two shapes. The physics page names the subject first: "Cosmic inflation: Is the theory
    // correct?". The chemistry page just asks: "What is the origin of homochirality?". Take the
    // name when there is one, and otherwise the question's first sentence.
    const named = /^([^:?.!]{3,90}):\s*(.{20,})$/.exec(text);
    const title = named && !QUESTION.test(named[1]) ? named[1].trim() : headline(text);
    const summary = named && !QUESTION.test(named[1]) ? named[2].trim() : text;

    // The first link in the untouched line is the article the problem belongs to. MediaWiki titles
    // start with a capital, so a link written in lower case still has to be asked for that way.
    const linked = /\[\[([^\]|#]+)/.exec(body)?.[1]?.trim();
    const target = linked ? linked[0].toUpperCase() + linked.slice(1) : undefined;
    const id = slug(title);
    if (!id || seen.has(id)) continue;
    seen.add(id);

    out.push({
      id,
      title,
      topic,
      summary,
      waitingOn: "A formal statement litmas can check, for every case, with unknowns.",
      // A bullet that links an article points at it. One that links nothing points at the section
      // of the list it came from: inventing an article name from a question only makes a dead link.
      link: target
        ? `${WIKI}/wiki/${encodeURIComponent(target.replace(/ /g, "_"))}`
        : `${WIKI}/wiki/${page.title}#${encodeURIComponent(section.replace(/ /g, "_"))}`,
      field: section,
      source: page.title.replace(/_/g, " "),
      license: LICENSE,
      detail: text,
      articles: articlesIn(body),
      sourceUrl: `${WIKI}/wiki/${page.title}#${encodeURIComponent(section.replace(/ /g, "_"))}`,
      revision,
    });
  }
  return out;
}

async function fetchWikitext(title: string): Promise<{ wikitext: string; body: unknown; revision: number }> {
  const url = `${WIKI}/w/api.php?action=parse&page=${title}&prop=wikitext|revid&format=json&formatversion=2`;
  const response = await fetch(url, { headers: { "user-agent": AGENT, accept: "application/json" } });
  if (!response.ok) throw new Error(`${title}: HTTP ${response.status}`);
  const body = (await response.json()) as { parse?: { wikitext?: string; revid?: number }; error?: { info?: string } };
  if (body.error) throw new Error(`${title}: ${body.error.info ?? "API error"}`);
  const wikitext = body.parse?.wikitext;
  if (!wikitext) throw new Error(`${title}: no wikitext in the answer`);
  return { wikitext, body, revision: body.parse?.revid ?? 0 };
}

async function main(): Promise<number> {
  const dryRun = process.argv.includes("--dry-run");
  const root = path.join(import.meta.dirname, "../..");
  const today = new Date().toISOString().slice(0, 10);
  const all: BeingStated[] = [];

  for (const page of pages) {
    const { wikitext, body, revision } = await fetchWikitext(page.title);
    const problems = readPage(wikitext, page, revision);
    const name = slug(page.title.replace(/_/g, " "));

    if (!dryRun) {
      // Exactly what the API said, so a parsing mistake can be traced without fetching again.
      mkdirSync(path.join(root, "data/raw"), { recursive: true });
      writeFileSync(
        path.join(root, "data/raw", `${today}-wikipedia-${name}.json`),
        JSON.stringify({ fetched: today, url: `${WIKI}/wiki/${page.title}`, license: LICENSE, api: body }, null, 2) + "\n",
      );
    }

    const perTopic = topics.map((t) => `${t}: ${problems.filter((p) => p.topic === t).length}`).filter((line) => !line.endsWith(" 0"));
    console.log(`${page.title}: ${problems.length} problems (${perTopic.join(", ")})`);
    all.push(...problems);
  }

  all.sort((a, b) => topics.indexOf(a.topic) - topics.indexOf(b.topic) || a.title.localeCompare(b.title));

  if (!dryRun) {
    mkdirSync(path.join(root, "data/clean"), { recursive: true });
    writeFileSync(
      path.join(root, "data/clean", "wikipedia-being-stated.json"),
      JSON.stringify(
        {
          note: "Generated by scripts/ingest-wikipedia.ts. Do not edit by hand; run the script again.",
          fetched: today,
          license: LICENSE,
          attribution: "Problem descriptions from Wikipedia, used under CC BY-SA 4.0. Shortened, and the wiki markup removed.",
          problems: all,
        },
        null,
        2,
      ) + "\n",
    );
  }

  console.log(`${all.length} problems in all${dryRun ? " (nothing written)" : ", written to data/clean/wikipedia-being-stated.json"}`);
  return all.length > 0 ? 0 : 1;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
