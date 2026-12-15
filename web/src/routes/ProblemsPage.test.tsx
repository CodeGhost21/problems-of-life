// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetCatalogCache } from "@/modules/problems/lib/catalog-api";
import type { RankedProblem } from "@/modules/ranking";
import { LocaleProvider } from "@/shared/i18n/LocaleProvider";
import { catalogRoutes } from "@/shared/testing/catalog-fixture";
import { fakeApi, json, render, settle } from "@/shared/testing/render";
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
const page = (offset: number) => `GET /api/problems/ranked?sort=hot&limit=1000&offset=${offset}`;

beforeEach(() => {
  resetCatalogCache();
  // A server that gives one row a page, so the rows the page needs are on the second and third pages.
  vi.stubGlobal(
    "fetch",
    fakeApi({
      ...catalogRoutes(),
      "GET /api/votes/counts?target=problem": () => json(200, { counts: {} }),
      [page(0)]: () => json(200, { problems: [ranked("escape-for-good", "repo", "Escape", 0)], total: 3, offset: 0 }),
      [page(1)]: () => json(200, { problems: [ranked("heavy-hydrogen-slows-a-drug", "repo", "Heavy hydrogen", 4)], total: 3, offset: 1 }),
      [page(2)]: () => json(200, { problems: [ranked("c-0000000000ab", "community", "A question from the third page", 2)], total: 3, offset: 2 }),
    }),
  );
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
  it("shows the answers of a problem past the first page of the ranking, and the community problems there", async () => {
    const { container } = await render(<LocaleProvider locale="en"><ProblemsPage /></LocaleProvider>, "/problems");
    await settle();
    expect(rowOf(container, "Heavy hydrogen slows a drug")).toContain("Answers 4");
    expect(rowOf(container, "A question from the third page")).toContain("Answers 2");
  });
});
