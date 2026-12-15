// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { click, fakeApi, gql, json, loadingView, neverAnswers, render, settle } from "@/shared/testing/render";
import { TrafficTrend } from "./TrafficTrend";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const report = (source: string, days: number) => ({
  source,
  days: Array.from({ length: days }, (_, i) => ({ date: new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10), visitors: 1000 + i, pageViews: 2500 + i })),
  totals: { visitors: days === 30 ? 30_435 : 94_005, pageViews: days === 30 ? 75_435 : 229_005 },
  change: { visitors: 12.5, pageViews: null },
});

const view = <TrafficTrend copy={en.sponsor.traffic} locale="en" />;
const byText = (root: HTMLElement, text: string) => [...root.querySelectorAll<HTMLElement>("button")].find((b) => b.textContent?.trim() === text) ?? null;

describe("TrafficTrend", () => {
  it("labels mock numbers as sample data, with a note", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GQL SponsorPage": () => gql({ stats: null, traffic: report("mock", 30) }) }));
    const { container } = await render(view);
    await settle();
    expect(container.textContent).toContain(en.sponsor.traffic.sample);
    expect(container.textContent).toContain(en.sponsor.traffic.sampleNote);
  });

  it("shows no sample badge for measured numbers", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GQL SponsorPage": () => gql({ stats: null, traffic: report("openpanel", 30) }) }));
    const { container } = await render(view);
    await settle();
    expect(container.textContent).toContain(en.sponsor.traffic.visitors);
    expect(container.textContent).not.toContain(en.sponsor.traffic.sample);
  });

  it("gives the chart a title, a summary and a hidden table of the days", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GQL SponsorPage": () => gql({ stats: null, traffic: report("mock", 30) }) }));
    const { container } = await render(view);
    await settle();
    const svg = container.querySelector("svg[role=img]");
    expect(svg?.querySelector("title")?.textContent).toBe(en.sponsor.traffic.chartTitle.replace("{days}", "30"));
    const summary = svg?.getAttribute("aria-label") ?? "";
    expect(summary).toContain("30,435");
    expect(summary).toContain("75,435");
    expect(container.querySelectorAll("table tbody tr")).toHaveLength(30);
    expect(container.textContent).toContain("+12.5%");
  });

  it("switches between 30 and 90 days", async () => {
    const fetch = fakeApi({
      "GQL SponsorPage": () => gql({ stats: null, traffic: report("mock", 30) }),
      "GQL TrafficRange": (_, variables) => gql({ traffic: variables.days === 90 ? report("mock", 90) : null }),
    });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(view);
    await settle();
    expect(byText(container, en.sponsor.traffic.range["30"])?.getAttribute("aria-pressed")).toBe("true");
    await click(byText(container, en.sponsor.traffic.range["90"]));
    await settle();
    expect(byText(container, en.sponsor.traffic.range["90"])?.getAttribute("aria-pressed")).toBe("true");
    expect(container.querySelectorAll("table tbody tr")).toHaveLength(90);
    expect(container.querySelector("svg[role=img]")?.getAttribute("aria-label")).toContain("94,005");
  });

  it("hides itself when traffic is off or the API fails", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GQL SponsorPage": () => json(503, { error: "not_configured" }) }));
    const off = await render(view);
    await settle();
    expect(off.container.innerHTML).toBe("");
    vi.stubGlobal("fetch", fakeApi({ "GQL SponsorPage": () => json(500, { error: "internal" }) }));
    const failed = await render(<TrafficTrend copy={en.sponsor.traffic} locale="en" />);
    await settle();
    expect(failed.container.innerHTML).toBe("");
  });
});

describe("TrafficTrend while it loads", () => {
  it("holds the totals and the chart's space with skeletons", async () => {
    vi.stubGlobal("fetch", neverAnswers());
    const { container } = await render(view);
    const shown = loadingView(container);
    expect(container.querySelectorAll("dl > div")).toHaveLength(2);
    expect(container.querySelector("[data-slot=skeleton].h-40")).not.toBeNull();
    expect(shown.status).toBe(en.sponsor.traffic.title);
    expect(shown.statusHidden).toBe(true);
  });
});
