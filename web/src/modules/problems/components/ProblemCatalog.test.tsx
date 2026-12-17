// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Loaded } from "@/shared/api";
import en from "@/shared/i18n/dictionaries/en.json";
import { click, fakeApi, gql, loadingView, render, settle } from "@/shared/testing/render";
import { blankCatalogQuery, type CatalogRow } from "../lib/catalog";
import { resetCatalogCache } from "../lib/catalog-api";
import type { TablePage } from "../lib/problems-page";
import { ProblemCatalog } from "./ProblemCatalog";

beforeEach(() => {
  resetCatalogCache();
  vi.stubGlobal("fetch", fakeApi({ "GQL VoteCounts": () => gql({ voteCounts: { "open-one": 3 } }) }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const row = (id: string, over: Partial<CatalogRow> = {}): CatalogRow => ({
  id,
  source: "listed",
  title: `Title of ${id}`,
  summary: "",
  topic: "physics",
  status: "open",
  test: false,
  field: null,
  effort: null,
  reach: null,
  use: null,
  parent: null,
  pieces: { total: 0, proved: 0 },
  votes: 0,
  bountyCents: 0,
  answers: 0,
  createdAt: null,
  score: null,
  order: 0,
  ...over,
});
const page = (rows: CatalogRow[], over: Partial<TablePage> = {}): TablePage => ({
  rows,
  total: 60,
  page: 2,
  pages: 3,
  from: 26,
  to: 50,
  parentTitles: new Map([["open-one", "The open one"]]),
  facets: { status: [], topic: [], stage: [], effort: [], reach: [], use: [], shape: [{ value: "all", count: 60 }, { value: "whole", count: 60 }, { value: "pieces", count: 0 }] },
  ...over,
});
const catalog = (table: Loaded<TablePage>, updating = false, reload = () => {}) => (
  <ProblemCatalog query={{ ...blankCatalogQuery, page: 2 }} table={table} updating={updating} reload={reload} dict={en} locale="en" votes={{ copy: en.votes, loginHref: "/login" }} />
);
const rowText = (c: Element) => [...c.querySelectorAll("tbody tr")].map((tr) => tr.textContent ?? "");

describe("ProblemCatalog", () => {
  it("draws the server's page: its rows in its order, the range, the parent's title and the pager", async () => {
    const { container } = await render(catalog({ kind: "ready", data: page([row("open-one", { answers: 4 }), row("piece", { parent: "open-one" })]) }));
    await settle();
    const rows = rowText(container);
    expect(rows[0]).toContain("Title of open-one");
    expect(rows[0]).toContain("Answers 4");
    expect(rows[1]).toContain("The open one");
    expect(container.textContent).toContain("26");
    expect(container.textContent).toContain("60");
    expect(container.querySelector("a[href='/problems?page=3']")).not.toBeNull();
  });

  it("shows the vote counts the buttons share, which are newer than the page's rows after a vote", async () => {
    const { container } = await render(catalog({ kind: "ready", data: page([row("open-one", { votes: 2 })]) }));
    await settle();
    expect(container.querySelector("tbody tr td:first-child button")?.textContent).toContain("3");
  });

  it("keeps the last page up, marked busy, while the next one loads", async () => {
    const { container } = await render(catalog({ kind: "ready", data: page([row("open-one")]) }, true));
    await settle();
    expect(rowText(container)[0]).toContain("Title of open-one");
    expect(container.querySelector("[aria-busy=true]")).not.toBeNull();
    expect(loadingView(container).status).toBe(en.problems.catalog.liveLoading);
  });

  it("says so and offers another try when the page cannot be read", async () => {
    const reload = vi.fn();
    const { container } = await render(catalog({ kind: "error", error: { kind: "network" } }, false, reload));
    await settle();
    expect(container.textContent).toContain(en.problems.load.error);
    await click([...container.querySelectorAll("button")].find((b) => b.textContent === en.problems.load.retry) ?? null);
    expect(reload).toHaveBeenCalled();
  });
});
