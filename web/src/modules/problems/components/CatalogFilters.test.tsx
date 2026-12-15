// @vitest-environment jsdom
import { act } from "react";
import { useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { click, render, type } from "@/shared/testing/render";
import { buildCatalog, catalogFacets, isCatalogNarrowed, parseCatalogQuery, type RawQuery } from "../lib/catalog";
import { getProblems, getUpcomingProblems } from "../lib/get-problems";
import { CatalogFilters, SEARCH_DELAY_MS } from "./CatalogFilters";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
});

function Where() {
  const { pathname, search } = useLocation();
  return <output data-where>{pathname + search}</output>;
}

function Filters() {
  const { search } = useLocation();
  const raw = Object.fromEntries(new URLSearchParams(search)) as RawQuery;
  const rows = buildCatalog(getProblems(), getUpcomingProblems(), null);
  const query = parseCatalogQuery(raw);
  return (
    <>
      <CatalogFilters query={query} facets={catalogFacets(rows, query)} narrowed={isCatalogNarrowed(query)} action="/en/problems" copy={en.problems.catalog} topics={en.problems.topic} />
      <Where />
    </>
  );
}

const where = (c: HTMLElement) => c.querySelector("[data-where]")!.textContent;
const wait = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));

describe("CatalogFilters", () => {
  it("narrows the list after a pause in typing, not on every key", async () => {
    const { container } = await render(<Filters />, "/en/problems");
    await type(container.querySelector("input[type=search]"), "dopa");
    await wait(SEARCH_DELAY_MS - 50);
    expect(where(container)).toBe("/en/problems");
    await wait(60);
    expect(where(container)).toBe("/en/problems?q=dopa");
  });

  it("empties the search with its clear button and lets the URL follow", async () => {
    const { container } = await render(<Filters />, "/en/problems?q=dopa");
    expect((container.querySelector("input[type=search]") as HTMLInputElement).value).toBe("dopa");
    await click(container.querySelector(`button[aria-label="${en.problems.catalog.clearSearch}"]`));
    await wait(SEARCH_DELAY_MS + 10);
    expect(where(container)).toBe("/en/problems");
    expect((container.querySelector("input[type=search]") as HTMLInputElement).value).toBe("");
  });

  it("names each filter with its choice, and offers Clear filters only when one narrows the list", async () => {
    const plain = await render(<Filters />, "/en/problems");
    expect(plain.container.querySelector(`[aria-label="${en.problems.catalog.status}: ${en.problems.catalog.any}"]`)).not.toBeNull();
    expect(plain.container.textContent).not.toContain(en.problems.catalog.clear);
    plain.unmount();
    const narrowed = await render(<Filters />, "/en/problems?status=stated");
    const status = narrowed.container.querySelector(`[aria-label="${en.problems.catalog.status}: ${en.problems.catalog.statuses.stated}"]`);
    expect(status?.className).toContain("text-litmus");
    expect(narrowed.container.querySelector("a[href='/en/problems']")?.textContent).toBe(en.problems.catalog.clear);
  });
});
