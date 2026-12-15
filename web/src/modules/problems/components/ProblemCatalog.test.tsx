// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { fakeApi, json, loadingView, neverAnswers, render, settle } from "@/shared/testing/render";
import type { LiveStats } from "../lib/catalog";
import { ProblemCatalog, type LiveState } from "./ProblemCatalog";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const catalog = (live: LiveState) => (
  <ProblemCatalog searchParams={{ sort: "title" }} live={live} dict={en} locale="en" votes={{ copy: en.votes, loginHref: "/en/login" }} />
);
const numberCells = (container: Element) =>
  [...container.querySelectorAll("tbody tr")].flatMap((tr) => [...tr.querySelectorAll("td")].slice(2).map((td) => td.textContent));
const voteCells = (container: Element) => [...container.querySelectorAll("tbody tr td:first-child")];

describe("ProblemCatalog while the live numbers load", () => {
  it("shows skeletons in every vote, answers and bounty cell, and the loading line only to screen readers", async () => {
    vi.stubGlobal("fetch", neverAnswers());
    const { container } = await render(catalog({ kind: "loading" }));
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
      fakeApi({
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
    vi.stubGlobal("fetch", fakeApi({}));
    const { container } = await render(catalog({ kind: "loading" }));
    await settle();
    expect(voteCells(container).every((cell) => cell.querySelector("button") === null)).toBe(true);
    document.body.innerHTML = "";
    const ready = await render(catalog({ kind: "ready", rows: [] }));
    await settle();
    expect(voteCells(ready.container).every((cell) => cell.querySelector("button") !== null)).toBe(true);
  });

  it("holds placeholder rows, not rows in the built-in order, until the ranking says the final order", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GET /api/votes/counts?target=problem": () => json(200, { counts: {} }) }));
    const at = (live: LiveState) => (
      <ProblemCatalog searchParams={{}} live={live} dict={en} locale="en" votes={{ copy: en.votes, loginHref: "/en/login" }} />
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
