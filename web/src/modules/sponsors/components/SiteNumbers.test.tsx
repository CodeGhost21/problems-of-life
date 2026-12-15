// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { fakeApi, gql, json, loadingView, neverAnswers, render, settle } from "@/shared/testing/render";
import { SiteNumbers } from "./SiteNumbers";
import { TrafficTrend } from "./TrafficTrend";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const stats = { users: 1204, solvers: 17, answers: 3051, provedAnswers: 88, problems: 141, communityProblems: 9, votes: 640, bountyCents: 1_250_000, sponsors: 2, wallets: 31, updatedAt: "2026-12-14T10:00:00.000Z" };

describe("SiteNumbers", () => {
  it("shows each live number with its label", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GQL SponsorPage": () => gql({ stats, traffic: null }) }));
    const { container } = await render(<SiteNumbers copy={en.sponsor.numbers} locale="en" />);
    await settle();
    const pairs = [...container.querySelectorAll("dl > div")].map((d) => [d.querySelector("dt")?.textContent, d.querySelector("dd")?.textContent]);
    expect(pairs).toContainEqual([en.sponsor.numbers.users, "1,204"]);
    expect(pairs).toContainEqual([en.sponsor.numbers.bountyCents, "$12,500"]);
    expect(pairs).toContainEqual([en.sponsor.numbers.wallets, "31"]);
  });

  it("is hidden when stats are off, and says so in a line when they fail", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GQL SponsorPage": () => json(503, { error: "not_configured" }) }));
    const off = await render(<SiteNumbers copy={en.sponsor.numbers} locale="en" />);
    await settle();
    expect(off.container.innerHTML).toBe("");
    vi.stubGlobal("fetch", fakeApi({}));
    const failed = await render(<SiteNumbers copy={en.sponsor.numbers} locale="en" />);
    await settle();
    expect(failed.container.textContent).toBe(en.sponsor.numbers.unavailable);
  });
});

describe("SiteNumbers on the sponsor page", () => {
  it("shares the page's one request with the traffic for the opening range", async () => {
    const traffic = { source: "openpanel", days: [{ date: "2026-12-14", visitors: 10, pageViews: 20 }], totals: { visitors: 10, pageViews: 20 }, change: { visitors: null, pageViews: null } };
    const fetch = fakeApi({ "GQL SponsorPage": (_, variables) => gql(variables.days === 30 ? { stats, traffic } : null) });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(<><TrafficTrend copy={en.sponsor.traffic} locale="en" /><SiteNumbers copy={en.sponsor.numbers} locale="en" /></>);
    await settle();
    expect(container.textContent).toContain("1,204");
    expect(container.querySelectorAll("table tbody tr")).toHaveLength(1);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe("SiteNumbers while it loads", () => {
  it("shows every box with its label and a skeleton for its number, so the grid does not pop in", async () => {
    vi.stubGlobal("fetch", neverAnswers());
    const { container } = await render(<SiteNumbers copy={en.sponsor.numbers} locale="en" />);
    const boxes = [...container.querySelectorAll("dl > div")];
    expect(boxes).toHaveLength(10);
    expect(boxes.map((b) => b.querySelector("dt")?.textContent)).toContain(en.sponsor.numbers.users);
    for (const box of boxes) expect(box.querySelector("dd [data-slot=skeleton]")).not.toBeNull();
    const view = loadingView(container);
    expect(view.status).toBe(en.sponsor.numbers.title);
    expect(view.statusHidden).toBe(true);
  });
});
