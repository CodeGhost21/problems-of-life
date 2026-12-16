// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetCatalogCache } from "@/modules/problems/lib/catalog-api";
import type { RankedProblem } from "@/modules/ranking";
import { LocaleProvider } from "@/shared/i18n/LocaleProvider";
import { catalogItems, catalogRoutes, catalogSite } from "@/shared/testing/catalog-fixture";
import { fakeApi, gql, render, settle } from "@/shared/testing/render";
import ProblemsPage from "./ProblemsPage";

const ranked = (id: string, kind: RankedProblem["kind"], title: string, answers: number): RankedProblem => ({
  id,
  kind,
  title,
  votes: 0,
  bountyCents: 0,
  answers,
  createdAt: "2026-12-15T00:00:00.000Z",
  score: 1,
});
const rest = {
  1: [{ ...ranked("heavy-hydrogen-slows-a-drug", "repo", "Heavy hydrogen", 4), reach: "10m-1b" }],
  2: [{ ...ranked("c-0000000000ab", "community", "A question from the third page", 2), score: 100 }],
} as Record<number, RankedProblem[]>;

let fetch: ReturnType<typeof fakeApi>;
beforeEach(() => {
  resetCatalogCache();
  // A server that gives one row a page, so the rows the page needs are on the second and third pages.
  // The page's one query holds the first page; the rest are asked for with RankedProblems.
  fetch = fakeApi({
    ...catalogRoutes(),
    "GQL ProblemsPage": () =>
      gql({
        catalogSite,
        catalog: { total: catalogItems.length, items: catalogItems },
        rankedProblems: { problems: [ranked("escape-for-good", "repo", "Escape", 0)], total: 3, offset: 0 },
        voteCounts: {},
      }),
    "GQL RankedProblems": (_init, v) => gql({ rankedProblems: { problems: rest[Number(v.offset)], total: 3, offset: v.offset } }),
  });
  vi.stubGlobal("fetch", fetch);
});

afterEach(() => {
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

const rowOf = (container: Element, title: string) =>
  [...container.querySelectorAll("tbody tr")].find((tr) => tr.textContent?.includes(title))?.textContent ?? "";

// The page read only the first 200 rows of the ranking, the server's cap, of 373: rows past the 200th
// showed 0 answers, and community problems past it were not listed at all.
describe("ProblemsPage", () => {
  // Solve lists the formalized problems. The rows still being formalized are at /formalize, and here
  // only when the stage filter asks for them, so these tests say which view they are looking at.
  it("lists the formalized problems only, and leaves what is still being formalized to /formalize", async () => {
    const solve = await render(<LocaleProvider locale="en"><ProblemsPage /></LocaleProvider>, "/problems");
    await settle();
    expect(rowOf(solve.container, "Heavy hydrogen slows a drug")).not.toBe("");
    // A problem being stated and a community problem: neither has a program, so neither can be answered.
    expect(rowOf(solve.container, "Turbulent flow")).toBe("");
    expect(rowOf(solve.container, "A question from the third page")).toBe("");
    solve.unmount();
    const all = await render(<LocaleProvider locale="en"><ProblemsPage /></LocaleProvider>, "/problems?stage=all");
    await settle();
    expect(rowOf(all.container, "Turbulent flow")).not.toBe("");
    expect(rowOf(all.container, "A question from the third page")).not.toBe("");
  });

  it("shows the answers of a problem past the first page of the ranking, and the community problems there", async () => {
    const { container } = await render(<LocaleProvider locale="en"><ProblemsPage /></LocaleProvider>, "/problems?stage=all");
    await settle();
    expect(rowOf(container, "Heavy hydrogen slows a drug")).toContain("Answers 4");
    expect(rowOf(container, "A question from the third page")).toContain("Answers 2");
  });

  it("shows the estimated reach and puts a checkable problem above a higher-scoring community proposal", async () => {
    const { container } = await render(<LocaleProvider locale="en"><ProblemsPage /></LocaleProvider>, "/problems?stage=all");
    await settle();
    const checkable = "Heavy hydrogen slows a drug";
    const community = "A question from the third page";
    const rows = [...container.querySelectorAll("tbody tr")].map((row) => row.textContent ?? "");
    expect(rowOf(container, checkable)).toContain("Estimated reach · 10M–1B people");
    expect(rowOf(container, community)).not.toContain("Estimated reach");
    expect(rows.findIndex((row) => row.includes(checkable))).toBeLessThan(rows.findIndex((row) => row.includes(community)));
  });

  it("asks one query for the page, the mini board's one, and only the ranking's further pages besides", async () => {
    await render(<LocaleProvider locale="en"><ProblemsPage /></LocaleProvider>, "/problems");
    await settle();
    const names = fetch.mock.calls.map(([url]) => new URL(String(url), "http://x").searchParams.get("operationName"));
    expect(names).toEqual(["LeaderboardRows", "ProblemsPage", "RankedProblems", "RankedProblems"]);
  });
});
