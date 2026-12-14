// Run with `npm run check`. Fails loudly if reading the problem list from a URL breaks.
// Pure functions over made-up problems: no files are read, so this never depends on what is listed.
import assert from "node:assert/strict";
import {
  blankQuery,
  facetsFor,
  isNarrowed,
  pageSize,
  parseQuery,
  selectProblems,
  toSearch,
  worthShowing,
  type Query,
} from "../src/modules/problems/lib/filter-problems.ts";
import type { Problem, UpcomingProblem } from "../src/modules/problems/types.ts";
import {
  blankUpcomingQuery,
  isUpcomingNarrowed,
  parseUpcomingQuery,
  selectUpcoming,
  toUpcomingSearch,
  upcomingFacetsFor,
  upcomingFields,
} from "../src/modules/problems/lib/filter-upcoming.ts";

const problem = (over: Partial<Problem> & Pick<Problem, "id">): Problem => ({
  title: over.id,
  topic: "physics",
  kind: "problem",
  status: "open",
  theorem: "a_theorem",
  proves: "",
  doesNotProve: "",
  source: "",
  statement: "",
  program: "",
  ...over,
});

const catalogue: Problem[] = [
  problem({ id: "escape-for-good", title: "Does a body above escape speed leave for good?", kind: "pipeline-test" }),
  problem({ id: "three-bodies", title: "Where do three bodies end up?", proves: "Erdős wrote about it" }),
  problem({ id: "methane", title: "Burning methane", topic: "chemistry", status: "proved" }),
  problem({ id: "white-dwarf", title: "A white dwarf's radius", topic: "astronomy", status: "refuted" }),
];

// A URL nobody typed: every field at its default.
assert.deepEqual(parseQuery({}), blankQuery);

// Anything unknown falls back, so no hand-typed URL can break the page.
assert.deepEqual(parseQuery({ topic: "banana", status: "maybe", kind: "x", sort: "cheapest", show: "-5" }), blankQuery);
assert.equal(parseQuery({ show: "40" }).show, 40);
assert.equal(parseQuery({ show: "99999999" }).show, 10_000); // one URL cannot ask for every row
assert.equal(parseQuery({ q: ["  twin primes  ", "ignored"] }).q, "twin primes"); // ?q=a&q=b takes the first
assert.equal(parseQuery({ q: "x".repeat(500) }).q.length, 200);
assert.equal(parseQuery({ topic: "chemistry" }).topic, "chemistry");

// A default never reaches the URL, and what does reach it parses back the same.
assert.equal(toSearch(blankQuery), "");
const narrowed: Query = { ...blankQuery, q: "methane", topic: "chemistry", sort: "title", show: 40 };
assert.equal(toSearch(narrowed), "?q=methane&topic=chemistry&sort=title&show=40");
assert.deepEqual(parseQuery(Object.fromEntries(new URLSearchParams(toSearch(narrowed).slice(1)))), narrowed);
assert.equal(isNarrowed(blankQuery), false);
assert.equal(isNarrowed({ ...blankQuery, show: 60 }), false); // paging is not narrowing
assert.equal(isNarrowed({ ...blankQuery, status: "proved" }), true);

const pick = (query: Partial<Query>) => selectProblems(catalogue, { ...blankQuery, ...query }).rows.map((p) => p.id);

// Search: accents and case are ignored, and every word has to appear somewhere.
assert.deepEqual(pick({ q: "methane" }), ["methane"]);
assert.deepEqual(pick({ q: "ERDOS" }), ["three-bodies"]); // folds to the ő in "Erdős"
assert.deepEqual(pick({ q: "three bodies" }), ["three-bodies"]);
assert.deepEqual(pick({ q: "three methane" }), []); // both words, or nothing
assert.deepEqual(pick({ q: "   " }), pick({})); // spaces are not a search

// Filters, and filters together.
assert.deepEqual(pick({ status: "proved" }), ["methane"]);
assert.deepEqual(pick({ kind: "pipeline-test" }), ["escape-for-good"]);
assert.deepEqual(pick({ topic: "physics", kind: "problem" }), ["three-bodies"]);

// Sorts. Real problems come before pipeline tests, and every sort ends in the title, so the order
// never depends on how the folders happened to be read.
assert.deepEqual(pick({ sort: "default" }).at(-1), "escape-for-good");
assert.deepEqual(pick({ sort: "open-first" })[0], "three-bodies");
// "Title A to Z" means exactly that: a pipeline test is not pushed to the end here.
assert.deepEqual(pick({ sort: "title" }), ["white-dwarf", "methane", "escape-for-good", "three-bodies"]);
assert.deepEqual(pick({ sort: "topic" }), ["three-bodies", "escape-for-good", "methane", "white-dwarf"]);

// Counts say what picking a choice would show, so a filter's own choice does not shrink its counts.
const facets = facetsFor(catalogue, { ...blankQuery, status: "proved" });
assert.deepEqual(
  facets.status.map((choice) => [choice.value, choice.count]),
  [["all", 4], ["open", 2], ["proved", 1], ["refuted", 1]],
);
// Another filter does still narrow them.
assert.deepEqual(
  facetsFor(catalogue, { ...blankQuery, topic: "chemistry" }).status.map((c) => [c.value, c.count]),
  [["all", 1], ["open", 0], ["proved", 1], ["refuted", 0]],
);
// A value no listed problem has is never offered: nothing here is quantum.
assert.deepEqual(facets.topic.map((choice) => choice.value), ["all", "physics", "chemistry", "astronomy"]);

// A filter with one choice narrows nothing, so it stays hidden until the catalogue earns it.
assert.equal(worthShowing(facetsFor([catalogue[0]], blankQuery).topic), false);
assert.equal(worthShowing(facets.topic), true);

// Paging. Everything fits on one page here, so there is nothing more to show.
const onePage = selectProblems(catalogue, blankQuery);
assert.equal(onePage.total, 4);
assert.equal(onePage.remaining, 0);
assert.equal(onePage.nextShow, null);

const many = Array.from({ length: 45 }, (_, i) => problem({ id: `p${String(i).padStart(2, "0")}` }));
const firstPage = selectProblems(many, blankQuery);
assert.equal(firstPage.rows.length, pageSize);
assert.equal(firstPage.total, 45);
assert.equal(firstPage.remaining, 45 - pageSize);
assert.equal(firstPage.nextShow, pageSize * 2);
const lastPage = selectProblems(many, { ...blankQuery, show: 40 });
assert.equal(lastPage.remaining, 5);
assert.equal(selectProblems(many, { ...blankQuery, show: 60 }).nextShow, null); // past the end, nothing more

console.log("problem list checks: ok");

// ---------------------------------------------------------------------------
// The list of problems being stated. Its params carry a `u`, so the two lists
// on /problems never read each other's URL.

const stated: UpcomingProblem[] = [
  { id: "ours", title: "Where do three bodies end up?", topic: "astronomy", summary: "s", waitingOn: "w", link: "l" },
  { id: "dark", title: "Dark matter", topic: "astronomy", summary: "What is it?", waitingOn: "w", link: "l", field: "Astronomy and astrophysics", source: "List of unsolved problems in physics" },
  { id: "turb", title: "Turbulence", topic: "physics", summary: "Navier–Stokes", waitingOn: "w", link: "l", field: "Fluid dynamics", source: "List of unsolved problems in physics" },
  { id: "cat", title: "Can catalysis be predicted?", topic: "chemistry", summary: "Can catalysis be predicted?", waitingOn: "w", link: "l", field: "Physical chemistry problems", source: "List of unsolved problems in chemistry" },
];

const fields = upcomingFields(stated);
assert.deepEqual(fields, ["Astronomy and astrophysics", "Fluid dynamics", "Physical chemistry problems"]);

assert.deepEqual(parseUpcomingQuery({}, fields), blankUpcomingQuery);
// It reads only its own params: the problem list's q and topic are not its business.
assert.deepEqual(parseUpcomingQuery({ q: "x", topic: "physics", show: "40" }, fields), blankUpcomingQuery);
assert.equal(parseUpcomingQuery({ utopic: "physics" }, fields).topic, "physics");
assert.equal(parseUpcomingQuery({ ufield: "Fluid dynamics" }, fields).field, "Fluid dynamics");
assert.equal(parseUpcomingQuery({ ufield: "Not a field" }, fields).field, "all"); // unknown falls back
assert.equal(parseUpcomingQuery({ ushow: "-9" }, fields).show, pageSize);

assert.equal(toUpcomingSearch(blankUpcomingQuery), "");
const narrowedStated = { ...blankUpcomingQuery, q: "dark", topic: "astronomy" as const, sort: "title" as const };
assert.equal(toUpcomingSearch(narrowedStated), "?uq=dark&utopic=astronomy&usort=title");
assert.equal(isUpcomingNarrowed(blankUpcomingQuery), false);
assert.equal(isUpcomingNarrowed(narrowedStated), true);

const take = (query: Partial<typeof blankUpcomingQuery>) =>
  selectUpcoming(stated, { ...blankUpcomingQuery, ...query }).rows.map((p) => p.id);

assert.deepEqual(take({ topic: "astronomy" }), ["ours", "dark"]); // ours first by default

// Default order ranks by where a problem came from: ours, then the ones we wrote as a checkable
// claim under a human problem, then litmas' own map, then outside lists.
const ranked: UpcomingProblem[] = [
  { id: "outside", title: "A", topic: "physics", summary: "s", waitingOn: "w", link: "l", source: "List of unsolved problems in physics" },
  { id: "gap", title: "B", topic: "physics", summary: "s", waitingOn: "w", link: "l", source: "litmas: the map of the world" },
  { id: "human", title: "C", topic: "physics", summary: "s", waitingOn: "w", link: "l", source: "Written by us" },
  { id: "mine", title: "D", topic: "physics", summary: "s", waitingOn: "w", link: "l" },
];
assert.deepEqual(
  selectUpcoming(ranked, blankUpcomingQuery).rows.map((p) => p.id),
  ["mine", "human", "gap", "outside"],
);
assert.deepEqual(take({ field: "Fluid dynamics" }), ["turb"]);
assert.deepEqual(take({ q: "navier" }), ["turb"]); // folds the accent in Navier–Stokes
assert.deepEqual(take({ q: "catalysis" }), ["cat"]);
assert.deepEqual(take({ sort: "title" })[0], "cat"); // "Can catalysis..." sorts first
// Topic order is the one in types.ts: physics, chemistry, astronomy, quantum. Then the title.
assert.deepEqual(take({ sort: "topic" }), ["turb", "cat", "dark", "ours"]);

// Counts again say what picking a choice would show.
const statedFacets = upcomingFacetsFor(stated, { ...blankUpcomingQuery, topic: "chemistry" });
assert.deepEqual(
  statedFacets.topic.map((c) => [c.value, c.count]),
  [["all", 4], ["physics", 1], ["chemistry", 1], ["astronomy", 2]],
);
assert.equal(statedFacets.field.find((c) => c.value === "Fluid dynamics")?.count, 0); // chemistry only

console.log("being-stated checks: ok");
