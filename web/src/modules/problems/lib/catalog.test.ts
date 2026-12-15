import { describe, expect, it } from "vitest";
import type { Problem, UpcomingProblem } from "../types";
import {
  blankCatalogQuery,
  buildCatalog,
  catalogFacets,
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
    const pick = (query: Partial<typeof blankCatalogQuery>) =>
      selectCatalog(rows, { ...blankCatalogQuery, ...query }).rows.map((row) => row.id);

    expect(pick({ effort: "easy" })).toEqual(["easy-wide", "easy-small"]);
    expect(pick({ reach: "1b-plus" })).toEqual(["easy-wide", "hard-wide"]);
    expect(pick({ effort: "easy", reach: "1b-plus" })).toEqual(["easy-wide"]);
    // A problem nobody has judged is unknown, not a member of every band.
    expect(pick({ effort: "easy" })).not.toContain("unjudged");
    expect(pick({})).toContain("unjudged");

    // Counts are taken with the field's own filter lifted, so each says what picking it would show.
    const facets = catalogFacets(rows, { ...blankCatalogQuery, effort: "easy" });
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
      selectCatalog(rows, { ...blankCatalogQuery, use }).rows.map((row) => row.id);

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
    const facets = catalogFacets(rows, { ...blankCatalogQuery, status: "open" });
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

  it("offers the first, last and nearby page numbers, with gaps marked", () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(5, 20)).toEqual([1, null, 4, 5, 6, null, 20]);
    expect(pageWindow(3, 20)).toEqual([1, 2, 3, 4, null, 20]);
    // A gap of one page shows that page rather than an ellipsis standing for it.
    expect(pageWindow(1, 4)).toEqual([1, 2, 3, 4]);
    expect(pageWindow(1, 9)).toEqual([1, 2, null, 9]);
  });
});
