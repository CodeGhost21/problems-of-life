// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { fakeApi, json, loadingView, neverAnswers, render, settle } from "@/shared/testing/render";
import { LeaderboardLive } from "./LeaderboardLive";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const rows = [
  { rank: 1, githubId: 1, handle: "ravi", renamed: false, firstProofs: 2, proved: 3, sent: 5, points: 36.3, boost: 1.1, wallet: "0x5290…9ee7", tiny: 1000 },
  { rank: 2, githubId: 2, handle: "ana", renamed: false, firstProofs: 0, proved: 1, sent: 2, points: 3, boost: 1, wallet: null, tiny: null },
];

const cells = (row: Element) => [...row.querySelectorAll("td")].map((td) => td.textContent);

describe("LeaderboardLive", () => {
  it("shows points, the boost and the wallet badges", async () => {
    const fetch = fakeApi({ "GET /api/leaderboard": () => json(200, { rows }) });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(<table><LeaderboardLive copy={en.leaderboard} columns={6} sort="firstProofs" locale="en" /></table>);
    await settle();
    const [first, second] = [...container.querySelectorAll("tbody tr")];
    expect(cells(first)[2]).toBe("36.3");
    expect(first.textContent).toContain("×1.1 boost");
    expect(first.textContent).toContain("Holds 1,000 TINY");
    expect(first.querySelector("[title='Wallet 0x5290…9ee7']")).not.toBeNull();
    expect(second.textContent).not.toContain("boost");
    expect(second.textContent).not.toContain("TINY");
  });

  it("shortens a full Solana address in the wallet badge to its first and last four characters", async () => {
    const solana = { ...rows[1], wallet: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU" };
    vi.stubGlobal("fetch", fakeApi({ "GET /api/leaderboard": () => json(200, { rows: [solana] }) }));
    const { container } = await render(<table><LeaderboardLive copy={en.leaderboard} columns={6} sort="firstProofs" locale="en" /></table>);
    await settle();
    expect(container.querySelector("[title='Wallet 7xKX…gAsU']")).not.toBeNull();
  });

  it("asks for the points order when sorted by points", async () => {
    const fetch = fakeApi({ "GET /api/leaderboard?sort=points": () => json(200, { rows }) });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(<table><LeaderboardLive copy={en.leaderboard} columns={6} sort="points" locale="en" /></table>);
    await settle();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(container.querySelectorAll("tbody tr")).toHaveLength(2);
  });

  it("shows a dash for points on a server that does not send them", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GET /api/leaderboard": () => json(200, { rows: [{ rank: 1, githubId: 1, handle: "old", renamed: false, firstProofs: 1, proved: 1, sent: 1 }] }) }));
    const { container } = await render(<table><LeaderboardLive copy={en.leaderboard} columns={6} sort="firstProofs" locale="en" /></table>);
    await settle();
    expect(cells(container.querySelector("tbody tr")!)[2]).toBe("—");
  });
});

describe("LeaderboardLive while it loads", () => {
  it("holds the table's shape with skeleton rows, and says it is loading only to screen readers", async () => {
    vi.stubGlobal("fetch", neverAnswers());
    const { container } = await render(<table><LeaderboardLive copy={en.leaderboard} columns={6} sort="firstProofs" locale="en" /></table>);
    const view = loadingView(container);
    const rows = [...container.querySelectorAll("tbody tr")];
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row.querySelectorAll("td")).toHaveLength(6);
    expect(view.skeletons).toBe(rows.length * 6);
    expect(view.status).toBe(en.leaderboard.loading);
    expect(view.statusHidden).toBe(true);
    expect(view.visibleText.trim()).toBe("");
  });
});
