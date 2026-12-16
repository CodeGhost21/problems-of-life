// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetCatalogCache } from "@/modules/problems/lib/catalog-api";
import { LocaleProvider } from "@/shared/i18n/LocaleProvider";
import { catalogRoutes, catalogSite } from "@/shared/testing/catalog-fixture";
import { fakeApi, gql, render, settle } from "@/shared/testing/render";
import ProblemsPage from "./ProblemsPage";

// One row of the server's problems table (GraphQL problemTable).
const row = (id: string, title: string, over: Record<string, unknown> = {}) => ({
  id,
  source: "listed",
  title,
  summary: "",
  topic: "chemistry",
  status: "open",
  test: false,
  field: null,
  effort: null,
  reach: null,
  use: null,
  parent: null,
  parentTitle: null,
  pieces: { total: 0, proved: 0 },
  votes: 0,
  bountyCents: 0,
  answers: 0,
  createdAt: "2026-12-15T00:00:00.000Z",
  score: 1,
  ...over,
});
const facets = {
  status: [{ value: "unproved", count: 2 }, { value: "all", count: 2 }, { value: "open", count: 2 }],
  topic: [{ value: "all", count: 2 }],
  stage: [{ value: "all", count: 3 }, { value: "formalized", count: 2 }, { value: "formalizing", count: 1 }],
  effort: [{ value: "all", count: 2 }],
  reach: [{ value: "all", count: 2 }],
  use: [{ value: "all", count: 2 }],
  shape: [{ value: "all", count: 2 }, { value: "whole", count: 1 }, { value: "pieces", count: 1 }],
};
const table = (rows: unknown[]) => ({ rows, total: rows.length, page: 1, pages: 1, from: rows.length ? 1 : 0, to: rows.length, facets });
const formalized = [
  row("heavy-hydrogen-slows-a-drug", "Heavy hydrogen slows a drug", { answers: 4, reach: "10m-1b" }),
  row("enzyme-kinetics", "Enzyme kinetics", { parent: "heavy-hydrogen-slows-a-drug", parentTitle: "Heavy hydrogen slows a drug" }),
];
const everyStage = [...formalized, row("c-0000000000ab", "A proposed question", { source: "proposed", status: "stated", answers: 2, score: 100 })];

let fetch: ReturnType<typeof fakeApi>;
beforeEach(() => {
  resetCatalogCache();
  fetch = fakeApi({
    ...catalogRoutes(),
    "GQL ProblemsPage": (_init, v) => gql({ catalogSite, problemTable: table(v.stage === "all" ? everyStage : formalized), voteCounts: {} }),
    "GQL LeaderboardRows": () => gql({ leaderboard: { rows: [] } }),
  });
  vi.stubGlobal("fetch", fetch);
});

afterEach(() => {
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

const page = (path: string) => render(<LocaleProvider locale="en"><ProblemsPage /></LocaleProvider>, path);
const rowOf = (container: Element, title: string) =>
  [...container.querySelectorAll("tbody tr")].find((tr) => tr.textContent?.includes(title))?.textContent ?? "";
// The GraphQL operations asked, in order (the session and this account's votes stay on REST).
const operations = () =>
  fetch.mock.calls.map(([url]) => new URL(String(url), "http://x")).filter((u) => u.pathname === "/api/graphql").map((u) => u.searchParams.get("operationName"));
const variablesOf = (name: string) =>
  fetch.mock.calls
    .map(([url]) => new URL(String(url), "http://x").searchParams)
    .filter((p) => p.get("operationName") === name)
    .map((p) => JSON.parse(p.get("variables") ?? "{}"));

describe("ProblemsPage", () => {
  // /problems asked ProblemsPage (the catalog, 1,000 ranked rows) and then RankedProblems twice more for
  // rows 1,000 to 2,137: three requests, about 1 MB, to show 25 rows. One page is asked now, and the
  // server filters, sorts and counts.
  it("asks one query for the page, with the URL's filters, and no further pages of the ranking", async () => {
    await page("/problems?stage=all&sort=bounty&page=2");
    await settle();
    expect(operations().filter((name) => name !== "LeaderboardRows")).toEqual(["ProblemsPage"]);
    expect(variablesOf("ProblemsPage")).toEqual([
      { q: "", status: "unproved", topic: "all", stage: "all", effort: "all", reach: "all", use: "all", shape: "all", sort: "bounty", page: 2 },
    ]);
  });

  it("shows the server's rows: the formalized ones by default, every stage when asked", async () => {
    const solve = await page("/problems");
    await settle();
    expect(rowOf(solve.container, "Heavy hydrogen slows a drug")).toContain("Answers 4");
    expect(rowOf(solve.container, "Heavy hydrogen slows a drug")).toContain("Estimated reach · 10M–1B people");
    expect(rowOf(solve.container, "Enzyme kinetics")).toContain("Heavy hydrogen slows a drug");
    expect(rowOf(solve.container, "A proposed question")).toBe("");
    solve.unmount();
    const all = await page("/problems?stage=all");
    await settle();
    expect(rowOf(all.container, "A proposed question")).toContain("Answers 2");
  });

  it("does not ask for the leaderboard board until it nears the screen", async () => {
    let seen: (entries: { isIntersecting: boolean }[]) => void = () => {};
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: typeof seen) {
          seen = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    await page("/problems");
    await settle();
    expect(operations()).not.toContain("LeaderboardRows");
    seen([{ isIntersecting: true }]);
    await settle();
    expect(operations()).toContain("LeaderboardRows");
  });
});
