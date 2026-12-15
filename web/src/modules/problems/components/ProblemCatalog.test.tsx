// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { catalogRoutes } from "@/shared/testing/catalog-fixture";
import { click, fakeApi, json, loadingView, render, settle } from "@/shared/testing/render";
import type { LiveStats } from "../lib/catalog";
import { resetCatalogCache } from "../lib/catalog-api";
import { ProblemCatalog, type LiveState } from "./ProblemCatalog";

// The problems come from the API; every test serves the fixture catalog beside what it is testing.
const api = (routes: Parameters<typeof fakeApi>[0] = {}) => fakeApi({ ...catalogRoutes(), ...routes });
const never = () => new Promise<Response>(() => {});

beforeEach(resetCatalogCache);
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const catalog = (live: LiveState) => (
  <ProblemCatalog searchParams={{ sort: "title" }} live={live} dict={en} locale="en" votes={{ copy: en.votes, loginHref: "/login" }} />
);
const numberCells = (container: Element) =>
  [...container.querySelectorAll("tbody tr")].flatMap((tr) => [...tr.querySelectorAll("td")].slice(2).map((td) => td.textContent));
const voteCells = (container: Element) => [...container.querySelectorAll("tbody tr td:first-child")];

describe("ProblemCatalog while the live numbers load", () => {
  it("shows skeletons in every vote, answers and bounty cell, and the loading line only to screen readers", async () => {
    vi.stubGlobal("fetch", api({ "GET /api/votes/counts?target=problem": never }));
    const { container } = await render(catalog({ kind: "loading" }));
    await settle();
    expect(voteCells(container).length).toBeGreaterThan(0);
    for (const cell of voteCells(container)) {
      expect(cell.querySelector("button")).toBeNull();
      expect(cell.querySelector("[data-slot=skeleton]")).not.toBeNull();
    }
    expect(numberCells(container).every((text) => text === "")).toBe(true);
    const view = loadingView(container);
    expect(view.status).toBe(en.problems.catalog.liveLoading);
    expect(view.statusHidden).toBe(true);
    expect(view.visibleText).not.toContain(en.problems.catalog.liveLoading);
  });

  it("keeps the votes as skeletons until the vote counts are in, so no count shows and then changes", async () => {
    let answer: (r: Response) => void = () => {};
    vi.stubGlobal(
      "fetch",
      api({
        "GET /api/votes/counts?target=problem": () => new Promise<Response>((resolve) => (answer = resolve)),
      }),
    );
    const rows: LiveStats[] = [];
    const { container } = await render(catalog({ kind: "ready", rows }));
    await settle();
    // The ranking is in (answers and bounty show), but the counts are not: no vote button yet.
    expect(voteCells(container).every((cell) => cell.querySelector("button") === null)).toBe(true);
    expect(numberCells(container).some((text) => text === "0")).toBe(true);
    answer(json(200, { counts: {} }));
    await settle();
    expect(voteCells(container).every((cell) => cell.querySelector("button") !== null)).toBe(true);
    expect(container.querySelector("[data-slot=skeleton]")).toBeNull();
  });

  it("falls back to the ranking's counts when the counts route fails, and shows them only once that is in", async () => {
    vi.stubGlobal("fetch", api());
    const { container } = await render(catalog({ kind: "loading" }));
    await settle();
    expect(voteCells(container).every((cell) => cell.querySelector("button") === null)).toBe(true);
    document.body.innerHTML = "";
    const ready = await render(catalog({ kind: "ready", rows: [] }));
    await settle();
    expect(voteCells(ready.container).every((cell) => cell.querySelector("button") !== null)).toBe(true);
  });

  it("holds placeholder rows, not rows in the built-in order, until the ranking says the final order", async () => {
    vi.stubGlobal("fetch", api({ "GET /api/votes/counts?target=problem": () => json(200, { counts: {} }) }));
    const at = (live: LiveState) => (
      <ProblemCatalog searchParams={{}} live={live} dict={en} locale="en" votes={{ copy: en.votes, loginHref: "/login" }} />
    );
    const loading = await render(at({ kind: "loading" }));
    await settle();
    const placeholders = loading.container.querySelectorAll("tbody tr[data-placeholder-row]").length;
    expect(placeholders).toBeGreaterThan(0);
    expect(loading.container.querySelectorAll("tbody a")).toHaveLength(0);
    loading.unmount();
    const ready = await render(at({ kind: "ready", rows: [] }));
    await settle();
    expect(ready.container.querySelectorAll("tbody tr[data-placeholder-row]")).toHaveLength(0);
    expect(ready.container.querySelectorAll("tbody a").length).toBe(placeholders);
  });
});

describe("ProblemCatalog while the problems load", () => {
  it("holds a loading line, only for screen readers, until the catalog answers", async () => {
    vi.stubGlobal("fetch", api({ "GET /api/catalog?limit=1000&offset=0": never }));
    const { container } = await render(catalog({ kind: "loading" }));
    await settle();
    const view = loadingView(container);
    expect(view.status).toBe(en.problems.load.loading);
    expect(view.statusHidden).toBe(true);
    expect(container.querySelectorAll("tbody a")).toHaveLength(0);
  });

  it("says so and offers another try when the catalog cannot be read, then shows it", async () => {
    let up = false;
    vi.stubGlobal("fetch", api({
      "GET /api/catalog?limit=1000&offset=0": () => (up ? catalogRoutes()["GET /api/catalog?limit=1000&offset=0"]() : json(500, { error: "internal", message: "" })),
      "GET /api/votes/counts?target=problem": () => json(200, { counts: {} }),
    }));
    const { container } = await render(catalog({ kind: "ready", rows: [] }));
    await settle();
    expect(container.textContent).toContain(en.problems.load.error);
    up = true;
    await click([...container.querySelectorAll("button")].find((b) => b.textContent === en.problems.load.retry) ?? null);
    await settle();
    expect(container.textContent).not.toContain(en.problems.load.error);
    expect(container.querySelectorAll("tbody a").length).toBeGreaterThan(0);
  });

  it("does not ask the API again when the table is drawn a second time", async () => {
    const fetcher = api({ "GET /api/votes/counts?target=problem": () => json(200, { counts: {} }) });
    vi.stubGlobal("fetch", fetcher);
    const first = await render(catalog({ kind: "ready", rows: [] }));
    await settle();
    first.unmount();
    await render(catalog({ kind: "ready", rows: [] }));
    expect(fetcher.mock.calls.filter(([url]) => String(url).includes("/api/catalog"))).toHaveLength(1);
  });
});
