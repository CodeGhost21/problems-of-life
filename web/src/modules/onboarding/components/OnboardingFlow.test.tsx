// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetSession } from "@/modules/account";
import en from "@/shared/i18n/dictionaries/en.json";
import { click, fakeApi, json, render, settle } from "@/shared/testing/render";
import { OnboardingFlow } from "./OnboardingFlow";
import { OnboardingRedirect } from "./OnboardingRedirect";

const user = { id: 1001, login: "ravi", name: null, avatarUrl: "https://avatars.githubusercontent.com/u/1001" };
const fresh = { completedAt: null, agentLinkedAt: null };
const signedIn = (onboarding: unknown = fresh, extra: Record<string, () => Response> = {}) => {
  const api = fakeApi({
    "GET /api/auth/session": () => json(200, onboarding === null ? { user } : { user, onboarding }),
    "GET /api/wallets/mine": () => json(200, { address: null }),
    "GQL WalletTiers": () => json(200, { data: { walletTiers: { chain: "solana", token: null, tiers: [] } } }),
    ...extra,
  });
  vi.stubGlobal("fetch", api);
  return api;
};

beforeEach(() => {
  window.scrollTo = vi.fn();
  forgetSession();
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const buttons = (root: HTMLElement) => [...root.querySelectorAll("button")];
const named = (root: HTMLElement, label: string) => buttons(root).find((b) => b.textContent === label) ?? null;

describe("OnboardingFlow", () => {
  it("opens on a welcome for the signed-in handle", async () => {
    signedIn();
    const { container } = await render(<OnboardingFlow dict={en} locale="en" catalog={{ kind: "ready", data: { listed: [], upcoming: [] } as never }} reload={() => {}} />, "/welcome");
    await settle();
    expect(container.querySelector("h1")?.textContent).toBe("You are in, @ravi");
    expect(container.textContent).toContain("Step 1 of 4");
  });

  it("walks to the agent step, which has the prompt for an agent with the handle in it", async () => {
    signedIn();
    const { container } = await render(<OnboardingFlow dict={en} locale="en" catalog={{ kind: "ready", data: { listed: [], upcoming: [] } as never }} reload={() => {}} />, "/welcome");
    await settle();
    await click(named(container, en.onboarding.next));
    await settle();
    expect(container.querySelector("h1")?.textContent).toBe(en.onboarding.agent.title);
    expect(container.textContent).toContain("My GitHub handle is ravi.");
    expect(container.textContent).toContain("pol setup --handle ravi");
  });

  it("lets the wallet step be skipped, and ends on the first-problem step", async () => {
    signedIn();
    const { container } = await render(<OnboardingFlow dict={en} locale="en" catalog={{ kind: "ready", data: { listed: [], upcoming: [] } as never }} reload={() => {}} />, "/welcome?step=wallet");
    await settle();
    expect(container.textContent).toContain(en.onboarding.optional);
    await click(named(container, en.onboarding.skipStep));
    await settle();
    expect(container.querySelector("h1")?.textContent).toBe(en.onboarding.start.title);
    expect(named(container, en.onboarding.start.finish)).not.toBeNull();
  });

  it("tells the server when the person skips setup, then goes to the dashboard", async () => {
    const api = signedIn(fresh, { "POST /api/onboarding/complete": () => json(200, { completedAt: "2026-12-15T09:00:00.000Z", agentLinkedAt: null }) });
    const { container } = await render(<OnboardingFlow dict={en} locale="en" catalog={{ kind: "ready", data: { listed: [], upcoming: [] } as never }} reload={() => {}} />, "/welcome");
    await settle();
    await click(named(container, en.onboarding.skipAll));
    await settle();
    expect(api.mock.calls.map(([url, init]) => `${init?.method ?? "GET"} ${url}`)).toContain("POST /api/onboarding/complete");
  });

  it("says so when the server has already seen the agent send a signed answer", async () => {
    signedIn({ completedAt: null, agentLinkedAt: "2026-12-14T10:00:00.000Z" });
    const { container } = await render(<OnboardingFlow dict={en} locale="en" catalog={{ kind: "ready", data: { listed: [], upcoming: [] } as never }} reload={() => {}} />, "/welcome?step=agent");
    await settle();
    expect(container.querySelector('[role="status"]')?.textContent).toContain("Your agent is linked");
  });
});

describe("OnboardingRedirect", () => {
  async function visitDashboard() {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const router = createMemoryRouter(
      [
        { path: "/dashboard", element: <><OnboardingRedirect locale="en" /><p>dashboard</p></> },
        { path: "/welcome", element: <p>welcome</p> },
      ],
      { initialEntries: ["/dashboard"] },
    );
    await act(async () => {
      createRoot(container).render(<RouterProvider router={router} />);
    });
    await settle();
    return router.state.location.pathname;
  }

  it("sends an account the server says has not been through the flow to /welcome", async () => {
    signedIn(fresh);
    expect(await visitDashboard()).toBe("/welcome");
  });

  it("leaves an account that has completed it on the dashboard", async () => {
    signedIn({ completedAt: "2026-12-15T09:00:00.000Z", agentLinkedAt: null });
    expect(await visitDashboard()).toBe("/dashboard");
  });

  it("sends nobody when the server does not say, rather than guessing", async () => {
    signedIn(null);
    expect(await visitDashboard()).toBe("/dashboard");
  });
});
