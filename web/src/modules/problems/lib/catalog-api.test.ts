import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { catalogItems, catalogRoutes, catalogSite } from "@/shared/testing/catalog-fixture";
import { fakeApi, json } from "@/shared/testing/render";
import {
  creditOf,
  fetchCatalogDetail,
  fetchCatalogList,
  fetchCatalogSite,
  peekCatalog,
  problemFromDetail,
  resetCatalogCache,
  splitCatalog,
  upcomingFromDetail,
  type CatalogDetail,
  type CatalogSummary,
} from "./catalog-api";

beforeEach(resetCatalogCache);
afterEach(() => vi.unstubAllGlobals());

const items = catalogItems as CatalogSummary[];

describe("fetching the catalog", () => {
  it("pages through the list until it has every problem", async () => {
    const page = (offset: number) => json(200, { total: 3, offset, items: items.slice(offset, Math.min(offset + 2, 3)), facets: {} });
    const fetcher = fakeApi({ "GET /api/catalog?limit=1000&offset=0": () => page(0), "GET /api/catalog?limit=1000&offset=2": () => page(2) });
    vi.stubGlobal("fetch", fetcher);
    const result = await fetchCatalogList();
    expect(result.ok && result.data.map((i) => i.id)).toEqual(items.slice(0, 3).map((i) => i.id));
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("keeps an answer, so a second ask is not a second request", async () => {
    const fetcher = fakeApi(catalogRoutes());
    vi.stubGlobal("fetch", fetcher);
    await Promise.all([fetchCatalogSite(), fetchCatalogSite()]);
    await fetchCatalogSite();
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(peekCatalog("site")).toMatchObject({ totumVersion: "0.4.0" });
  });

  it("does not keep a failure", async () => {
    let calls = 0;
    vi.stubGlobal("fetch", fakeApi({ "GET /api/catalog/site": () => (++calls === 1 ? json(500, { error: "internal", message: "" }) : json(200, catalogSite)) }));
    expect((await fetchCatalogSite()).ok).toBe(false);
    expect((await fetchCatalogSite()).ok).toBe(true);
  });

  it("reads one problem by its id, and reports an unknown one as 404", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GET /api/catalog/nope": () => json(404, { error: "unknown_problem", message: "There is no problem with that id." }) }));
    const result = await fetchCatalogDetail("nope");
    expect(result).toMatchObject({ ok: false, error: { kind: "http", status: 404, code: "unknown_problem" } });
  });
});

describe("the catalog on the site's own types", () => {
  const data = splitCatalog(items);

  it("tells listed problems from the ones being stated, and the hand-written ones apart", () => {
    expect(data.listed.map((p) => p.id)).toContain("escape-for-good");
    expect(data.listed.every((p) => p.status === "open" || p.status === "proved")).toBe(true);
    expect(data.listed.find((p) => p.id === "escape-for-good")).toMatchObject({ kind: "pipeline-test", topic: "physics" });
    expect(data.stated.map((p) => p.id)).toContain("isotope-half-life-and-dose");
    expect(data.worth.map((p) => p.id)).toEqual(["isotope-half-life-and-dose"]);
    expect(data.listed.map((p) => p.id)).not.toContain("turbulent-flow");
  });

  it("carries the piece counts and the parent", () => {
    expect(data.listed.find((p) => p.id === "heavy-hydrogen-slows-a-drug")?.pieces).toEqual({ total: 1, proved: 0 });
    expect(data.listed.find((p) => p.id === "enzyme-kinetics")?.parent).toBe("heavy-hydrogen-slows-a-drug");
  });

  it("fills a listed problem from its detail", () => {
    const detail = { ...items[0], theorem: "it_never_comes_back", proves: "It never falls back.", origin: "A pipeline test.", statement: "s\n", program: "p\n", plan: "plan\n", gap: null, reduction: { by: "ravi", pr: 3, at: null }, children: ["a"], createdAt: null, sourceInfo: null } as CatalogDetail;
    expect(problemFromDetail(detail)).toMatchObject({ theorem: "it_never_comes_back", proves: "It never falls back.", source: "A pipeline test.", statement: "s", program: "p", plan: "plan", children: ["a"], reduction: { by: "ravi" } });
  });

  it("reads a problem being stated from its entry, and the hand-written ones as the site always showed them", () => {
    const detail = { ...items.find((i) => i.id === "isotope-half-life-and-dose")!, entry: { id: "isotope-half-life-and-dose", title: "T", topic: "chemistry", goal: "The goal", claim: "The claim", sources: [{ label: "x", url: "https://x.test" }] }, children: [], plan: null, gap: null, reduction: null, createdAt: null, sourceInfo: null } as unknown as CatalogDetail;
    expect(upcomingFromDetail(detail)).toMatchObject({ summary: "The goal", detail: "The claim", link: "https://x.test", field: "Worth solving", source: "Written by us" });
    const wiki = { ...items.find((i) => i.id === "turbulent-flow")!, entry: { id: "turbulent-flow", title: "Turbulent flow", topic: "physics", summary: "S", waitingOn: "W", link: "L", source: "Wikipedia", articles: [] }, children: [], plan: null, gap: null, reduction: null, createdAt: null, sourceInfo: null } as unknown as CatalogDetail;
    expect(upcomingFromDetail(wiki)).toMatchObject({ summary: "S", waitingOn: "W", link: "L", source: "Wikipedia", field: "Fluid dynamics" });
  });

  it("credits every file, with the Wikipedia read's licence and date", () => {
    expect(creditOf(catalogSite.sources)).toEqual({ attribution: "Gaps read from totum. Text from Wikipedia, CC BY-SA 4.0.", license: "CC BY-SA 4.0", fetched: "2026-12-13" });
  });
});
