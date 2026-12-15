// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { fakeApi, json, loadingView, neverAnswers, render, settle } from "@/shared/testing/render";
import type { Highlights } from "../lib/highlights";
import { AwardsWall, FirstsAndPrizes, Podium, SuccessNumbers, TinyBoost } from "./Showcase";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const copy = en.leaderboard;
const items = en.profile.items;

const highlights: Highlights = {
  totals: { people: 4, firstProofs: 3, proved: 12, prizes: 1, prizeCents: 250000, awards: 17 },
  firstProofs: [{ handle: "ravi", problem: "escape-for-good", title: "Escape for good", at: "2026-12-14T10:00:00.000Z", parent: "rocket" }],
  prizes: [{ handle: "ana", problem: "escape-for-good", title: "Escape for good", amountCents: 250000, at: "2026-12-14T11:00:00.000Z" }],
  awards: [
    { id: "solver", kind: "badge", holders: 4, top: [{ handle: "ravi", tier: 3 }, { handle: "ana", tier: 1 }] },
    { id: "first-proof", kind: "trophy", holders: 2, top: [{ handle: "ravi", tier: 2 }] },
    { id: "prize-winner", kind: "trophy", holders: 0, top: [] },
  ],
  updatedAt: "2026-12-14T12:00:00.000Z",
};

const row = (rank: number, handle: string, points: number, boost = 1) => ({
  rank, githubId: rank, handle, renamed: false, firstProofs: rank === 1 ? 2 : 0, proved: 3, sent: 5, points, boost, wallet: null, tiny: null,
});

describe("the leaderboard showcase", () => {
  it("counts what has been won, money in dollars", async () => {
    const { container } = await render(<SuccessNumbers data={highlights} copy={copy} locale="en" />);
    const figures = [...container.querySelectorAll("dl > div")].map((d) => `${d.querySelector("dt")?.textContent}: ${d.querySelector("dd")?.textContent}`);
    expect(figures).toEqual([
      "People who proved a problem: 4",
      "First proofs: 3",
      "Proofs passed: 12",
      "Trophies and badges earned: 17",
      "Paid in prizes: $2,500",
    ]);
  });

  it("names who proved first and who was paid, with links to their profiles and problems", async () => {
    const { container } = await render(<FirstsAndPrizes data={highlights} copy={copy} locale="en" />);
    const links = [...container.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(links).toContain("/en/u/ravi");
    expect(links).toContain("/en/u/ana");
    expect(links).toContain("/en/problems/escape-for-good");
    expect(container.textContent).toContain("Piece");
    expect(container.textContent).toContain("$2,500");
  });

  it("says so when nothing has been won yet, and points to the open problems", async () => {
    const empty = { ...highlights, firstProofs: [], prizes: [] };
    const { container } = await render(<FirstsAndPrizes data={empty} copy={copy} locale="en" />);
    expect(container.textContent).toContain(copy.firsts.empty);
    expect(container.textContent).toContain(copy.prizes.empty);
    expect(container.querySelector("a[href='/en/problems?status=open']")).not.toBeNull();
  });

  it("lists trophies before badges, with holders, and invites the first holder of an empty one", async () => {
    const { container } = await render(<AwardsWall data={highlights} copy={copy} items={items} locale="en" />);
    const cards = [...container.querySelectorAll("section > ul > li")];
    expect(cards.map((c) => c.querySelector(".font-semibold")?.textContent)).toEqual([items["first-proof"].name, items["prize-winner"].name, items.solver.name]);
    expect(cards[0].textContent).toContain("2 holders");
    expect(cards[1].textContent).toContain(copy.awards.none);
    expect(cards[2].textContent).toContain("4 holders");
    expect(cards[2].textContent).toContain("raviIII");
  });

  it("puts the top three on the podium by points, with their boost and their earned awards", async () => {
    const profile = (handle: string) => () =>
      json(200, {
        handle,
        achievements: [
          { id: "first-proof", kind: "trophy", tier: 1, tiers: [1], have: 1, next: null, earnedAt: null },
          { id: "early", kind: "badge", tier: 0, tiers: [1], have: 0, next: 1, earnedAt: null },
        ],
      });
    vi.stubGlobal(
      "fetch",
      fakeApi({
        "GET /api/leaderboard?sort=points": () => json(200, { rows: [row(1, "ravi", 36.3, 1.5), row(2, "ana", 9), row(3, "li", 3), row(4, "jo", 1)] }),
        "GET /api/users/ravi": profile("ravi"),
        "GET /api/users/ana": profile("ana"),
        "GET /api/users/li": profile("li"),
      }),
    );
    const { container } = await render(<Podium copy={copy} items={items} locale="en" />);
    await settle();
    const places = [...container.querySelectorAll("ol > li")];
    expect(places.map((p) => p.querySelector("a")?.textContent)).toEqual(["ravi", "ana", "li"]);
    expect(places[0].textContent).toContain("36.3 points");
    expect(places[0].textContent).toContain("×1.5 TINY boost");
    expect(places[1].textContent).not.toContain("boost");
    expect(places[0].textContent).toContain(items["first-proof"].name);
    expect(places[0].textContent).not.toContain(items.early.name);
  });

  it("leaves the top spot open when nobody has points yet", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GET /api/leaderboard?sort=points": () => json(200, { rows: [] }) }));
    const { container } = await render(<Podium copy={copy} items={items} locale="en" />);
    await settle();
    expect(container.textContent).toContain(copy.podium.empty);
  });

  it("pitches TINY with the server's tiers and a worked example at the top tier", async () => {
    vi.stubGlobal(
      "fetch",
      fakeApi({
        "GET /api/wallets/tiers": () =>
          json(200, { chain: "solana", token: "TinyMint111", tiers: [{ min: 1000000, boost: 2 }, { min: 100000, boost: 1.5 }, { min: 10000000, boost: 3 }] }),
      }),
    );
    const { container } = await render(<TinyBoost copy={copy} locale="en" />);
    await settle();
    const tiers = [...container.querySelectorAll("ol > li")].map((li) => li.textContent);
    expect(tiers).toEqual(["100,000 TINY or more×1.5 points", "1,000,000 TINY or more×2 points", "10,000,000 TINY or more×3 points"]);
    expect(container.textContent).toContain("Holding 10,000,000 TINY, they count as 300.");
    expect(container.textContent).toContain(copy.tinyBoost.fine);
    expect(container.querySelector("a[href='/en/wallet']")).not.toBeNull();
    expect(container.querySelector("a[href='https://solscan.io/token/TinyMint111']")).not.toBeNull();
  });

  it("hides the TINY pitch when wallets are off on the server", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GET /api/wallets/tiers": () => json(503, { error: "not_configured", message: "off" }) }));
    const { container } = await render(<TinyBoost copy={copy} locale="en" />);
    await settle();
    expect(container.textContent).toBe("");
  });
});

describe("Showcase while it loads", () => {
  it("shows the podium in outline, three cards of skeletons under its heading, instead of nothing", async () => {
    vi.stubGlobal("fetch", neverAnswers());
    const { container } = await render(<Podium copy={copy} items={items} locale="en" />);
    expect(container.querySelector("h2")?.textContent).toBe(copy.podium.title);
    const places = [...container.querySelectorAll("ol > li")];
    expect(places).toHaveLength(3);
    for (const place of places) expect(place.querySelector("[data-slot=skeleton]")).not.toBeNull();
  });

  it("shows the TINY pitch's words with skeleton tiers while the tiers load", async () => {
    vi.stubGlobal("fetch", neverAnswers());
    const { container } = await render(<TinyBoost copy={copy} locale="en" />);
    expect(container.textContent).toContain(copy.tinyBoost.title);
    const tiers = [...container.querySelectorAll("ol > li")];
    expect(tiers.length).toBeGreaterThan(0);
    for (const tier of tiers) expect(tier.textContent).toBe("");
    expect(loadingView(container).skeletons).toBeGreaterThan(tiers.length);
  });

  it("shows the success numbers' labels with a skeleton for each count before the highlights arrive", async () => {
    const { container } = await render(<SuccessNumbers data={null} copy={copy} locale="en" />);
    const boxes = [...container.querySelectorAll("dl > div")];
    expect(boxes.map((b) => b.querySelector("dt")?.textContent)).toEqual([
      copy.success.people, copy.success.firstProofs, copy.success.proved, copy.success.awards, copy.success.prizes,
    ]);
    for (const box of boxes) expect(box.querySelector("dd")?.textContent).toBe("");
    expect(loadingView(container).skeletons).toBe(6);
  });
});
