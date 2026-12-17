// @vitest-environment jsdom
import { act } from "react";
import { useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { click, render, type } from "@/shared/testing/render";
import { isCatalogNarrowed, parseCatalogQuery, type CatalogFacets, type CatalogQuery, type RawQuery } from "../lib/catalog";
import { CatalogFilters, SEARCH_DELAY_MS } from "./CatalogFilters";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
});

// The facets the server would send (GraphQL problemTable) for 4 listed problems and 36 being stated.
// A search for one stated row leaves only the formalizing stage.
function facetsFor(query: CatalogQuery): CatalogFacets {
  const all = (count: number) => [{ value: "all" as const, count }];
  return {
    status: [{ value: "unproved", count: 39 }, { value: "all", count: 40 }, { value: "open", count: 2 }, { value: "proved", count: 1 }, { value: "stated", count: 36 }],
    topic: all(40),
    stage: query.q ? [{ value: "all", count: 1 }, { value: query.q === "Heavy hydrogen" ? "formalized" : "formalizing", count: 1 }] : [{ value: "all", count: 40 }, { value: "formalized", count: 4 }, { value: "formalizing", count: 36 }],
    effort: all(40),
    reach: all(40),
    use: all(40),
    shape: [{ value: "all", count: 40 }, { value: "whole", count: 40 }, { value: "pieces", count: 0 }],
  };
}

function Where() {
  const { pathname, search } = useLocation();
  return <output data-where>{pathname + search}</output>;
}

function Filters() {
  const { search } = useLocation();
  const raw = Object.fromEntries(new URLSearchParams(search)) as RawQuery;
  const query = parseCatalogQuery(raw);
  return (
    <>
      <CatalogFilters query={query} facets={facetsFor(query)} narrowed={isCatalogNarrowed(query)} action="/problems" copy={en.problems.catalog} topics={en.problems.topic} />
      <Where />
    </>
  );
}

const where = (c: HTMLElement) => c.querySelector("[data-where]")!.textContent;
const wait = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));

describe("CatalogFilters", () => {
  it("narrows the list after a pause in typing, not on every key", async () => {
    const { container } = await render(<Filters />, "/problems");
    await type(container.querySelector("input[type=search]"), "dopa");
    await wait(SEARCH_DELAY_MS - 50);
    expect(where(container)).toBe("/problems");
    await wait(60);
    expect(where(container)).toBe("/problems?q=dopa");
  });

  it("empties the search with its clear button and lets the URL follow", async () => {
    const { container } = await render(<Filters />, "/problems?q=dopa");
    expect((container.querySelector("input[type=search]") as HTMLInputElement).value).toBe("dopa");
    await click(container.querySelector(`button[aria-label="${en.problems.catalog.clearSearch}"]`));
    await wait(SEARCH_DELAY_MS + 10);
    expect(where(container)).toBe("/problems");
    expect((container.querySelector("input[type=search]") as HTMLInputElement).value).toBe("");
  });

  it("names each filter with its choice, and offers Clear filters only when one narrows the list", async () => {
    const plain = await render(<Filters />, "/problems");
    expect(plain.container.querySelector(`[aria-label="${en.problems.catalog.status}: ${en.problems.catalog.statuses.unproved}"]`)).not.toBeNull();
    expect(plain.container.textContent).not.toContain(en.problems.catalog.clear);
    plain.unmount();
    const narrowed = await render(<Filters />, "/problems?status=stated");
    const status = narrowed.container.querySelector(`[aria-label="${en.problems.catalog.status}: ${en.problems.catalog.statuses.stated}"]`);
    expect(status?.className).toContain("text-litmus");
    expect(narrowed.container.querySelector("a[href='/problems']")?.textContent).toBe(en.problems.catalog.clear);
  });

  it("stands at the formalized stage without calling it a filter, and marks any other stage as one", async () => {
    const copy = en.problems.catalog;
    const stage = (c: HTMLElement, label: string) => c.querySelector(`[aria-label="${copy.stage}: ${label}"]`);
    const plain = await render(<Filters />, "/problems");
    // The default stage is where Solve stands, so the pill is not marked as narrowing the list.
    expect(stage(plain.container, copy.stages.formalized)?.className).not.toContain("text-litmus");
    expect(plain.container.textContent).not.toContain(copy.clear);
    plain.unmount();
    const backlog = await render(<Filters />, "/problems?stage=formalizing");
    expect(stage(backlog.container, copy.stages.formalizing)?.className).toContain("text-litmus");
    expect(backlog.container.querySelector("a[href='/problems']")?.textContent).toBe(copy.clear);
    backlog.unmount();
    // An address from before the filter was a stage still opens the stage it meant.
    const legacy = await render(<Filters />, "/problems?source=proposed");
    expect(stage(legacy.container, copy.stages.formalizing)).not.toBeNull();
  });

  it("keeps Stage reachable when a search matches only unformalized rows", async () => {
    // "Turbulent flow" is a stated row, which the default stage hides. If Stage disappeared with it the
    // reader would see no matches and no way back to them.
    const { container } = await render(<Filters />, "/problems?q=Turbulent%20flow");
    const stage = container.querySelector(`[aria-label^="${en.problems.catalog.stage}: "]`);
    expect(stage).not.toBeNull();
    expect(stage?.getAttribute("aria-label")).toBe(`${en.problems.catalog.stage}: ${en.problems.catalog.stages.formalized}`);
  });

  it("hides Stage when every row is already formalized, since All is the only other choice", async () => {
    // catalogFacets always prepends an "all" choice, so it must not count as somewhere else to go.
    const { container } = await render(<Filters />, "/problems?q=Heavy%20hydrogen");
    const stage = container.querySelector(`[aria-label^="${en.problems.catalog.stage}: "]`);
    expect(stage).toBeNull();
  });
});
