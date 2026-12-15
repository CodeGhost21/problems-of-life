// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { click, fakeApi, json, render, settle } from "@/shared/testing/render";
import { useOnboardingStore } from "../lib/onboarding-store";
import { OnboardingFlow } from "./OnboardingFlow";
import { OnboardingRedirect } from "./OnboardingRedirect";

const user = { id: 1001, login: "ravi", name: null, avatarUrl: "https://avatars.githubusercontent.com/u/1001" };
const signedIn = () => vi.stubGlobal("fetch", fakeApi({
  "GET /api/auth/session": () => json(200, { user }),
  "GET /api/wallets/mine": () => json(200, { address: null }),
  "GET /api/wallets/tiers": () => json(200, { tiers: [] }),
}));

beforeEach(() => {
  useOnboardingStore.setState({ seen: [] });
  window.scrollTo = vi.fn();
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
    const { container } = await render(<OnboardingFlow dict={en} locale="en" problems={[]} />, "/welcome");
    await settle();
    expect(container.querySelector("h1")?.textContent).toBe("You are in, @ravi");
    expect(container.textContent).toContain("Step 1 of 4");
  });

  it("walks to the agent step, which has the prompt for an agent with the handle in it", async () => {
    signedIn();
    const { container } = await render(<OnboardingFlow dict={en} locale="en" problems={[]} />, "/welcome");
    await settle();
    await click(named(container, en.onboarding.next));
    await settle();
    expect(container.querySelector("h1")?.textContent).toBe(en.onboarding.agent.title);
    expect(container.textContent).toContain("My GitHub handle is ravi.");
    expect(container.textContent).toContain("pol setup --handle ravi");
  });

  it("lets the wallet step be skipped, and ends on the first-problem step", async () => {
    signedIn();
    const { container } = await render(<OnboardingFlow dict={en} locale="en" problems={[]} />, "/welcome?step=wallet");
    await settle();
    expect(container.textContent).toContain(en.onboarding.optional);
    await click(named(container, en.onboarding.skipStep));
    await settle();
    expect(container.querySelector("h1")?.textContent).toBe(en.onboarding.start.title);
    expect(named(container, en.onboarding.start.finish)).not.toBeNull();
  });

  it("remembers the account as seen when it skips setup", async () => {
    signedIn();
    const { container } = await render(<OnboardingFlow dict={en} locale="en" problems={[]} />, "/welcome");
    await settle();
    await click(named(container, en.onboarding.skipAll));
    expect(useOnboardingStore.getState().seen).toEqual([1001]);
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

  it("sends an account that has not seen the flow to /welcome", async () => {
    signedIn();
    expect(await visitDashboard()).toBe("/welcome");
  });

  it("leaves an account that has seen it on the dashboard", async () => {
    signedIn();
    useOnboardingStore.setState({ seen: [1001] });
    expect(await visitDashboard()).toBe("/dashboard");
  });
});
