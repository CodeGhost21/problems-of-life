// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { fakeApi, gql, json, render, settle } from "@/shared/testing/render";
import { YourAnswers } from "./YourAnswers";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const session = () => json(200, { user: { id: 1001, login: "ravi-new", name: null, avatarUrl: "https://avatars.githubusercontent.com/u/1001" } });

it("finds the signed-in person's row by account id, so a renamed handle still finds it", async () => {
  const fetch = fakeApi({
    "GET /api/auth/session": session,
    "GQL DashboardStanding": () => gql({ leaderboard: { rows: [
      { rank: 1, githubId: 7, handle: "ana", renamed: false, firstProofs: 0, proved: 9, sent: 9 },
      { rank: 2, githubId: 1001, handle: "ravi", renamed: true, firstProofs: 1, proved: 3, sent: 5 },
    ] } }),
  });
  vi.stubGlobal("fetch", fetch);
  const { container } = await render(<YourAnswers copy={en.dashboard.you} intake="pol" />);
  await settle();
  const figures = [...container.querySelectorAll("dl > div")].map((d) => `${d.querySelector("dt")?.textContent}: ${d.querySelector("dd")?.textContent}`);
  expect(figures).toEqual([`${en.dashboard.you.rank}: 2`, `${en.dashboard.you.proved}: 3`, `${en.dashboard.you.sent}: 5`]);
  expect(fetch.mock.calls.filter(([url]) => String(url).includes("/api/graphql"))).toHaveLength(1);
});

it("says the standings are unavailable when the leaderboard is", async () => {
  vi.stubGlobal("fetch", fakeApi({
    "GET /api/auth/session": session,
    "GQL DashboardStanding": () => gql({ leaderboard: null }, [[["leaderboard"], "leaderboard_unavailable"]]),
  }));
  const { container } = await render(<YourAnswers copy={en.dashboard.you} intake="pol" />);
  await settle();
  expect(container.textContent).toBe(en.dashboard.you.unavailable);
});
