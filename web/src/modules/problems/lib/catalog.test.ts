import { describe, expect, it } from "vitest";
import type { Problem, UpcomingProblem } from "../types";
import {
  blankCatalogQuery,
  buildCatalog,
  catalogFacets,
  isCatalogNarrowed,
  parseCatalogQuery,
  pageWindow,
  selectCatalog,
  toCatalogSearch,
  type LiveStats,
} from "./catalog";

const problem = (over: Partial<Problem> & Pick<Problem, "id">): Problem => ({
  title: over.id,
  topic: "physics",
  kind: "problem",
  status: "open",
  theorem: "t",
  proves: "",
  doesNotProve: "",
  source: "",
  statement: "",
  parent: null,
  gap: null,
  plan: null,
  reduction: null,
  children: [],
  pieces: { total: 0, proved: 0 },
  ...over,
});
const stated = (id: string, over: Partial<UpcomingProblem> = {}): UpcomingProblem => ({
  id,
  title: id,
  topic: "chemistry",
  summary: `about ${id}`,
  waitingOn: "",
  link: "",
  ...over,
});
const live = (id: string, over: Partial<LiveStats> = {}): LiveStats => ({
  id,
  kind: "repo",
  title: id,
  votes: 0,
  bountyCents: 0,
  answers: 0,
  createdAt: "2026-12-01T00:00:00Z",
  score: 0,
  ...over,
});

const listed = [
  problem({ id: "test", kind: "pipeline-test" }),
  problem({ id: "proved-one", status: "proved" }),
  problem({ id: "open-one", pieces: { total: 2, proved: 1 } }),
  problem({ id: "piece-a", parent: "open-one", topic: "chemistry" }),
];

describe("the problem catalogue", () => {
  it("narrows by effort and by how many people a problem reaches", () => {
    const rows = buildCatalog(
      [],
      [
        stated("easy-wide", { effort: "easy", reach: "1b-plus" }),
        stated("easy-small", { effort: "easy", reach: "1k-100k" }),
        stated("hard-wide", { effort: "hard", reach: "1b-plus" }),
        stated("unjudged"),
      ],
      null,
    );
    // Effort and reach are judged on the problems still being formalized, so this asks for that stage.
    const pick = (query: Partial<typeof blankCatalogQuery>) =>
      selectCatalog(rows, { ...blankCatalogQuery, stage: "formalizing", ...query }).rows.map((row) => row.id);

    expect(pick({ effort: "easy" })).toEqual(["easy-wide", "easy-small"]);
    expect(pick({ reach: "1b-plus" })).toEqual(["easy-wide", "hard-wide"]);
    expect(pick({ effort: "easy", reach: "1b-plus" })).toEqual(["easy-wide"]);
    // A problem nobody has judged is unknown, not a member of every band.
    expect(pick({ effort: "easy" })).not.toContain("unjudged");
    expect(pick({})).toContain("unjudged");

    // Counts are taken with the field's own filter lifted, so each says what picking it would show.
    const facets = catalogFacets(rows, { ...blankCatalogQuery, stage: "formalizing", effort: "easy" });
    expect(facets.effort.find((c) => c.value === "hard")?.count).toBe(1);
    expect(facets.reach.find((c) => c.value === "1b-plus")?.count).toBe(1);
  });

  it("separates problems whose answer changes a decision from those that only explain", () => {
    const rows = buildCatalog(
      [],
      [
        stated("salt", { lever: "Which salt a highway authority buys." }),
        stated("mri", { explanatory: true }),
        stated("toast", { explanatory: true, playful: true }),
        stated("unjudged"),
      ],
      null,
    );
    const pick = (use: "decides" | "explains" | "all") =>
      selectCatalog(rows, { ...blankCatalogQuery, stage: "formalizing", use }).rows.map((row) => row.id);

    expect(pick("decides")).toEqual(["salt"]);
    expect(pick("explains")).toEqual(["mri", "toast"]);
    expect(pick("all")).toHaveLength(4);
    // A problem nobody has judged is neither, so it does not pad either answer.
    expect(pick("decides")).not.toContain("unjudged");
    expect(pick("explains")).not.toContain("unjudged");
  });

  it("leaves proved problems out by default and shows them when asked", () => {
    const rows = buildCatalog(listed, [stated("wiki-1")], null);
    const ids = (status: "unproved" | "all" | "proved") => selectCatalog(rows, { ...blankCatalogQuery, status }).rows.map((row) => row.id);
    expect(ids("unproved")).not.toContain("proved-one");
    expect(ids("unproved")).toContain("open-one");
    expect(ids("all")).toContain("proved-one");
    expect(ids("proved")).toEqual(["proved-one"]);
    // The facet counts say what each choice would show.
    const status = catalogFacets(rows, blankCatalogQuery).status;
    expect(status.find((c) => c.value === "unproved")?.count).toBe(ids("unproved").length);
    expect(status.find((c) => c.value === "all")?.count).toBe(ids("all").length);
  });

  it("lists only the formalized problems, and the rest only when the stage asks for them", () => {
    const rows = buildCatalog(listed, [stated("wiki-1")], [live("c-abc", { kind: "community", title: "A question" })]);
    const ids = (query: Partial<typeof blankCatalogQuery>) =>
      selectCatalog(rows, { ...blankCatalogQuery, status: "all", ...query }).rows.map((row) => row.id);

    // Solve is for what can be answered: the listed problems, the ones a totum program checks.
    expect([...ids({})].sort()).toEqual(["open-one", "piece-a", "proved-one", "test"]);
    expect(ids({})).not.toContain("wiki-1");
    expect(ids({})).not.toContain("c-abc");
    // Nothing is thrown away: the ones still being formalized are one filter away, with Formalize's own.
    expect([...ids({ stage: "formalizing" })].sort()).toEqual(["c-abc", "wiki-1"]);
    expect(ids({ stage: "all" })).toHaveLength(6);
    // The stage filter does not change what the status filter does: proved is still hidden by default.
    expect(selectCatalog(rows, blankCatalogQuery).rows.map((row) => row.id)).not.toContain("proved-one");
  });

  it("reads one field spelled two ways as one field, and finds its rows under either spelling", () => {
    // Wikipedia's headings are capitalised, the API's fields are not, and both land in row.field.
    const rows = buildCatalog(
      [],
      [
        stated("wiki-1", { field: "Fluid dynamics" }),
        stated("api-1", { field: "fluid dynamics" }),
        stated("api-2", { field: "fluid dynamics" }),
        stated("other", { field: "Optics" }),
      ],
      null,
    );
    const backlog = { ...blankCatalogQuery, stage: "formalizing" as const };
    const group = (shown: { field: string | null }[]) => {
      const counts = new Map<string, number>();
      for (const row of shown) if (row.field) counts.set(row.field, (counts.get(row.field) ?? 0) + 1);
      return [...counts].sort();
    };
    // One entry for the field, with every row of either spelling counted under it, not two of 1 and 2.
    expect(group(selectCatalog(rows, backlog).rows)).toEqual([["Fluid dynamics", 3], ["Optics", 1]]);
    // Which spelling wins does not depend on the order the rows arrived in.
    const flipped = buildCatalog([], [stated("api-1", { field: "fluid dynamics" }), stated("wiki-1", { field: "Fluid dynamics" })], null);
    expect(group(selectCatalog(flipped, backlog).rows)).toEqual([["Fluid dynamics", 2]]);
    // Searching the field still catches the rows of both spellings, whichever spelling is typed.
    const found = (q: string) => selectCatalog(rows, { ...backlog, q }).rows.map((row) => row.id).sort();
    expect(found("fluid dynamics")).toEqual(["api-1", "api-2", "wiki-1"]);
    expect(found("FLUID Dynamics")).toEqual(["api-1", "api-2", "wiki-1"]);
  });

  it("counts each stage, so the filter says how many are still being formalized", () => {
    const rows = buildCatalog(listed, [stated("wiki-1")], [live("c-abc", { kind: "community", title: "A question" })]);
    expect(catalogFacets(rows, { ...blankCatalogQuery, status: "all" }).stage).toEqual([
      { value: "all", count: 6 },
      { value: "formalized", count: 4 },
      { value: "formalizing", count: 2 },
    ]);
  });

  it("carries the stage through the URL, leaves the default out, and reads an old ?source= link as a stage", () => {
    expect(toCatalogSearch(blankCatalogQuery)).toBe("");
    expect(toCatalogSearch({ ...blankCatalogQuery, stage: "all" })).toBe("?stage=all");
    expect(toCatalogSearch({ ...blankCatalogQuery, stage: "formalizing" })).toBe("?stage=formalizing");
    expect(parseCatalogQuery({}).stage).toBe("formalized");
    expect(parseCatalogQuery({ stage: "formalizing" }).stage).toBe("formalizing");
    // Anything unknown falls back to the default, so no hand-typed URL breaks the page.
    expect(parseCatalogQuery({ stage: "listed" }).stage).toBe("formalized");
    // The filter was a provenance ("source") before it was a stage: those links land where they meant.
    expect(parseCatalogQuery({ source: "listed" }).stage).toBe("formalized");
    expect(parseCatalogQuery({ source: "stated" }).stage).toBe("formalizing");
    expect(parseCatalogQuery({ source: "community" }).stage).toBe("formalizing");
    expect(parseCatalogQuery({ source: "nonsense" }).stage).toBe("formalized");
    expect(parseCatalogQuery({ source: "community", stage: "all" }).stage).toBe("all");
    // The default stage is not a narrowing, so it offers no "Clear filters".
    expect(isCatalogNarrowed(blankCatalogQuery)).toBe(false);
    expect(isCatalogNarrowed({ ...blankCatalogQuery, stage: "all" })).toBe(true);
  });

  it("keeps the default out of the URL and writes 'all' when proved problems are asked for", () => {
    expect(toCatalogSearch({ ...blankCatalogQuery, status: "all" })).toBe("?status=all");
    expect(parseCatalogQuery({ status: "all" }).status).toBe("all");
    expect(parseCatalogQuery({}).status).toBe("unproved");
  });

  it("carries effort and reach through the URL, and leaves them out at their default", () => {
    expect(toCatalogSearch({ ...blankCatalogQuery, effort: "easy", reach: "10m-1b" })).toBe("?effort=easy&reach=10m-1b");
    expect(toCatalogSearch(blankCatalogQuery)).toBe("");
    expect(parseCatalogQuery({ effort: "easy", reach: "10m-1b" })).toMatchObject({ effort: "easy", reach: "10m-1b" });
    // Anything unknown falls back, so no hand-typed URL breaks the page.
    expect(parseCatalogQuery({ effort: "trivial", reach: "everyone" })).toMatchObject({ effort: "all", reach: "all" });
  });

  it("lists real open problems first, then proved, pipeline tests, problems being stated and community ones", () => {
    const rows = buildCatalog(listed, [stated("wiki-1"), stated("open-one")], [live("c-abc", { kind: "community", title: "Community" })]);
    expect(rows.map((row) => row.id)).toEqual(["open-one", "piece-a", "proved-one", "test", "wiki-1", "c-abc"]);
    expect(rows.find((row) => row.id === "c-abc")).toMatchObject({ source: "community", status: "stated" });
  });

  it("takes every problem's votes from the counts when the API has them, problems being stated too", () => {
    const ranked = [live("open-one", { votes: 5 })];
    const before = buildCatalog(listed, [stated("wiki-1")], ranked);
    expect(before.find((row) => row.id === "open-one")?.votes).toBe(5);
    expect(before.find((row) => row.id === "wiki-1")?.votes).toBe(0);
    const after = buildCatalog(listed, [stated("wiki-1")], ranked, new Map([["open-one", 6], ["wiki-1", 2]]));
    expect(after.find((row) => row.id === "open-one")?.votes).toBe(6);
    expect(after.find((row) => row.id === "wiki-1")?.votes).toBe(2);
    expect(after.find((row) => row.id === "proved-one")?.votes).toBe(0);
  });

  it("reads any URL without breaking, and writes back only what differs from the defaults", () => {
    expect(parseCatalogQuery({})).toEqual(blankCatalogQuery);
    expect(parseCatalogQuery({ status: "maybe", sort: "cheap", page: "-3", shape: "x" })).toEqual(blankCatalogQuery);
    const query = parseCatalogQuery({ q: " escape ", status: "open", sort: "bounty", page: "3", shape: "pieces" });
    expect(toCatalogSearch(query)).toBe("?q=escape&status=open&shape=pieces&sort=bounty&page=3");
    expect(parseCatalogQuery(Object.fromEntries(new URLSearchParams(toCatalogSearch(query))))).toEqual(query);
    expect(toCatalogSearch(blankCatalogQuery)).toBe("");
  });

  it("shows one page at a time and clamps a page past the end to the last one", () => {
    const many = Array.from({ length: 60 }, (_, i) => problem({ id: `p${String(i).padStart(2, "0")}` }));
    const rows = buildCatalog(many, [], null);
    const second = selectCatalog(rows, { ...blankCatalogQuery, page: 2 });
    expect(second).toMatchObject({ total: 60, page: 2, pages: 3, from: 26, to: 50 });
    expect(second.rows).toHaveLength(25);
    expect(selectCatalog(rows, { ...blankCatalogQuery, page: 99 })).toMatchObject({ page: 3, from: 51, to: 60 });
    expect(selectCatalog([], blankCatalogQuery)).toMatchObject({ total: 0, page: 1, pages: 1, from: 0, to: 0 });
  });

  it("sorts by the server's numbers when it has them, and keeps the built-in order for ties", () => {
    const rows = buildCatalog(listed, [], [live("proved-one", { votes: 9, score: 5 }), live("test", { bountyCents: 5000, score: 1 })]);
    const all = { ...blankCatalogQuery, status: "all" as const };
    expect(selectCatalog(rows, { ...all, sort: "top" }).rows[0].id).toBe("proved-one");
    expect(selectCatalog(rows, { ...blankCatalogQuery, sort: "bounty" }).rows[0].id).toBe("test");
    expect(selectCatalog(rows, all).rows.map((row) => row.id)).toEqual(["proved-one", "open-one", "piece-a", "test"]);
    // With the API off, hot is the built-in order.
    expect(selectCatalog(buildCatalog(listed, [], null), blankCatalogQuery).rows[0].id).toBe("open-one");
  });

  it("finds words in any order, ignoring case and accents, and narrows to whole problems or pieces", () => {
    const rows = buildCatalog([...listed, problem({ id: "erdos", title: "Erdős on bodies" })], [], null);
    expect(selectCatalog(rows, { ...blankCatalogQuery, q: "BODIES erdos" }).rows.map((row) => row.id)).toEqual(["erdos"]);
    expect(selectCatalog(rows, { ...blankCatalogQuery, shape: "pieces" }).rows.map((row) => row.id)).toEqual(["piece-a"]);
    expect(selectCatalog(rows, { ...blankCatalogQuery, shape: "whole" }).total).toBe(3);
  });

  it("counts what each filter choice would show, and offers only values that exist", () => {
    const rows = buildCatalog(listed, [stated("wiki-1")], null);
    const facets = catalogFacets(rows, { ...blankCatalogQuery, stage: "all", status: "open" });
    // The status filter's own counts ignore the status already picked.
    expect(facets.status).toEqual([
      { value: "unproved", count: 4 },
      { value: "all", count: 5 },
      { value: "open", count: 3 },
      { value: "proved", count: 1 },
      { value: "stated", count: 1 },
    ]);
    expect(facets.topic.map((choice) => choice.value)).toEqual(["all", "physics", "chemistry"]);
    expect(facets.shape).toEqual([
      { value: "all", count: 3 },
      { value: "whole", count: 2 },
      { value: "pieces", count: 1 },
    ]);
  });

  it("offers no choice that would show nothing: at the formalized stage, 'being stated' is not a status", () => {
    const rows = buildCatalog(listed, [stated("wiki-1")], null);
    // The default stage leaves only the listed problems, so the statuses only they have are offered.
    expect(catalogFacets(rows, blankCatalogQuery).status).toEqual([
      { value: "unproved", count: 3 },
      { value: "all", count: 4 },
      { value: "open", count: 3 },
      { value: "proved", count: 1 },
    ]);
    expect(catalogFacets(rows, { ...blankCatalogQuery, stage: "all" }).status.map((choice) => choice.value)).toContain("stated");
  });

  it("offers the first, last and nearby page numbers, with gaps marked", () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(5, 20)).toEqual([1, null, 4, 5, 6, null, 20]);
    expect(pageWindow(3, 20)).toEqual([1, 2, 3, 4, null, 20]);
    // A gap of one page shows that page rather than an ellipsis standing for it.
    expect(pageWindow(1, 4)).toEqual([1, 2, 3, 4]);
    expect(pageWindow(1, 9)).toEqual([1, 2, null, 9]);
  });

  it("reads an old source address as the stage it meant, and never breaks on a crafted one", () => {
    expect(parseCatalogQuery({ source: "listed" }).stage).toBe("formalized");
    expect(parseCatalogQuery({ source: "stated" }).stage).toBe("formalizing");
    expect(parseCatalogQuery({ source: "community" }).stage).toBe("formalizing");
    // ?source=all showed every source before, so it must still mean every stage.
    expect(parseCatalogQuery({ source: "all" }).stage).toBe("all");
    // An inherited property is not a stage: the lookup must find nothing and fall back.
    expect(parseCatalogQuery({ source: "__proto__" }).stage).toBe("formalized");
    expect(parseCatalogQuery({ source: "constructor" }).stage).toBe("formalized");
    expect(parseCatalogQuery({ source: "toString" }).stage).toBe("formalized");
    expect(parseCatalogQuery({}).stage).toBe("formalized");
    // An explicit stage always wins over an old source.
    expect(parseCatalogQuery({ stage: "all", source: "listed" }).stage).toBe("all");
  });
});
