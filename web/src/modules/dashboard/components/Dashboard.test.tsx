// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { fakeApi, gql, json, render, settle } from "@/shared/testing/render";
import { Dashboard } from "./Dashboard";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("Dashboard", () => {
  it("has a Payouts section that sets up payouts through Stripe", async () => {
    vi.stubGlobal("fetch", fakeApi({
      "GET /api/auth/session": () => json(200, { user: { id: 1001, login: "ravi", name: null, avatarUrl: "https://avatars.githubusercontent.com/u/1001" } }),
      "GQL DashboardStanding": () => gql({ leaderboard: { rows: [] } }),
      "GET /api/payouts/account": () => json(200, { status: "none", country: null, requirementsDue: 0 }),
      "GET /api/payouts/mine": () => json(200, { payouts: [] }),
    }));
    const { container } = await render(<Dashboard dict={en} locale="en" catalog={{ kind: "ready", data: { listed: [], stated: [], worth: [] } }} reload={() => {}} />, "/dashboard");
    await settle();
    expect(container.querySelector("#payouts-title")?.textContent).toBe(en.payouts.title);
    expect(container.textContent).toContain(en.payouts.setUp);
  });
});
