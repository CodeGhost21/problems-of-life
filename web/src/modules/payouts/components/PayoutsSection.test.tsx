// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { choose, click, fakeApi, json, render, settle } from "@/shared/testing/render";
import { PayoutsSection } from "./PayoutsSection";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const copy = en.payouts;
const sent = { id: "po1", problemId: "three-bodies", amountCents: 50_000, currency: "usd", status: "sent", createdAt: "2026-12-14T10:00:00.000Z", sentAt: "2026-12-15T11:00:00.000Z" };
const mine = (payouts: unknown[] = []) => () => json(200, { payouts });

/** A blank tab as window.open("", "_blank") gives one: it records where it is sent and whether it closed. */
const blankTab = () => ({ opener: {} as unknown, location: { href: "about:blank" }, close: vi.fn() });
type Tab = ReturnType<typeof blankTab>;
const section = (redirect = vi.fn(), openWindow: () => Tab | null = () => null) => (
  <PayoutsSection copy={copy} locale="en" redirect={redirect} openWindow={openWindow as () => Window | null} />
);
const dashboardRoutes = (dashboard: () => Response) => ({
  "GET /api/payouts/account": () => json(200, { status: "enabled", country: "US", requirementsDue: 0 }),
  "GET /api/payouts/mine": mine(),
  "POST /api/payouts/account/dashboard": dashboard,
});
const stripeDashboard = "https://connect.stripe.com/express/acct_1/xyz";
const button = (root: HTMLElement, text: string) => [...root.querySelectorAll("button")].find((b) => b.textContent === text) ?? null;
const posted = (fetch: ReturnType<typeof fakeApi>, path: string) => {
  const call = fetch.mock.calls.find((c) => c[1]?.method === "POST" && String(c[0]) === path);
  return call ? JSON.parse(String(call[1]?.body)) : undefined;
};

describe("PayoutsSection", () => {
  it("with no account: offers a country, United States first, and sends the solver to Stripe to set up", async () => {
    const fetch = fakeApi({
      "GET /api/payouts/account": () => json(200, { status: "none", country: null, requirementsDue: 0 }),
      "GET /api/payouts/mine": mine(),
      "POST /api/payouts/account": () => json(200, { url: "https://connect.stripe.com/setup/e/acct_1/abc" }),
    });
    vi.stubGlobal("fetch", fetch);
    const redirect = vi.fn();
    const { container } = await render(section(redirect));
    await settle();
    const select = container.querySelector("select[name=country]") as HTMLSelectElement;
    expect(select.options[0].value).toBe("US");
    expect(select.options[0].textContent).toBe("United States");
    expect(select.value).toBe("US");
    expect(container.textContent).toContain(copy.note);
    await choose(select, "DE");
    await click(button(container, copy.setUp));
    await settle();
    expect(posted(fetch, "/api/payouts/account")).toEqual({ country: "DE" });
    expect(fetch.mock.calls.every((c) => c[1]?.credentials === "same-origin")).toBe(true);
    expect(redirect).toHaveBeenCalledWith("https://connect.stripe.com/setup/e/acct_1/abc");
  });

  it("does not follow a link that is not https", async () => {
    vi.stubGlobal("fetch", fakeApi({
      "GET /api/payouts/account": () => json(200, { status: "none" }),
      "GET /api/payouts/mine": mine(),
      "POST /api/payouts/account": () => json(200, { url: "javascript:alert(1)" }),
    }));
    const redirect = vi.fn();
    const { container } = await render(section(redirect));
    await settle();
    await click(button(container, copy.setUp));
    await settle();
    expect(redirect).not.toHaveBeenCalled();
    expect(container.textContent).toContain(copy.errors.failed);
  });

  it("says the country is set when the server refuses a change", async () => {
    vi.stubGlobal("fetch", fakeApi({
      "GET /api/payouts/account": () => json(200, { status: "none" }),
      "GET /api/payouts/mine": mine(),
      "POST /api/payouts/account": () => json(400, { error: "country_locked", message: "" }),
    }));
    const { container } = await render(section());
    await settle();
    await click(button(container, copy.setUp));
    await settle();
    expect(container.textContent).toContain(copy.errors.countryLocked);
  });

  it("while pending: says how many items are left and sends the solver back to Stripe with their country", async () => {
    const fetch = fakeApi({
      "GET /api/payouts/account": () => json(200, { status: "pending", country: "GB", requirementsDue: 3 }),
      "GET /api/payouts/mine": mine(),
      "POST /api/payouts/account": () => json(200, { url: "https://connect.stripe.com/setup/e/acct_1/def" }),
    });
    vi.stubGlobal("fetch", fetch);
    const redirect = vi.fn();
    const { container } = await render(section(redirect));
    await settle();
    expect(container.textContent).toContain("3 items left to fill in.");
    expect(container.querySelector("select")).toBeNull();
    await click(button(container, copy.finish));
    await settle();
    expect(posted(fetch, "/api/payouts/account")).toEqual({ country: "GB" });
    expect(redirect).toHaveBeenCalledWith("https://connect.stripe.com/setup/e/acct_1/def");
  });

  it("once enabled: opens the tab on the click, before asking the server, then sends it to the Stripe dashboard", async () => {
    let tabWhenAsked: Tab | null | undefined;
    const tab = blankTab();
    const fetch = fakeApi({ ...dashboardRoutes(() => json(200, { url: stripeDashboard })), "GET /api/payouts/mine": mine([sent]) });
    vi.stubGlobal("fetch", fetch);
    const redirect = vi.fn();
    const openWindow = vi.fn(() => {
      tabWhenAsked = fetch.mock.calls.some((c) => c[1]?.method === "POST") ? null : tab;
      return tab;
    });
    const { container } = await render(section(redirect, openWindow));
    await settle();
    expect(container.textContent).toContain(copy.enabled);
    const row = container.querySelector("[data-payout=po1]")!.textContent!;
    expect(row).toContain("three-bodies");
    expect(row).toContain("$500");
    expect(row).toContain(copy.list.statuses.sent);
    expect(row).toContain("Awarded Dec 14, 2026");
    expect(row).toContain("Sent Dec 15, 2026");
    await click(button(container, copy.dashboard));
    await settle();
    expect(posted(fetch, "/api/payouts/account/dashboard")).toEqual({});
    expect(tabWhenAsked).toBe(tab);
    expect(tab.location.href).toBe(stripeDashboard);
    expect(tab.opener).toBeNull();
    expect(tab.close).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("opens the Stripe dashboard in this tab when the browser blocks a new one", async () => {
    vi.stubGlobal("fetch", fakeApi(dashboardRoutes(() => json(200, { url: stripeDashboard }))));
    const redirect = vi.fn();
    const { container } = await render(section(redirect, () => null));
    await settle();
    await click(button(container, copy.dashboard));
    await settle();
    expect(redirect).toHaveBeenCalledWith(stripeDashboard);
  });

  it("closes the blank tab and says so when the server gives no dashboard link", async () => {
    vi.stubGlobal("fetch", fakeApi(dashboardRoutes(() => json(409, { error: "not_enabled", message: "" }))));
    const tab = blankTab();
    const redirect = vi.fn();
    const { container } = await render(section(redirect, () => tab));
    await settle();
    await click(button(container, copy.dashboard));
    await settle();
    expect(tab.close).toHaveBeenCalled();
    expect(tab.location.href).toBe("about:blank");
    expect(redirect).not.toHaveBeenCalled();
    expect(container.textContent).toContain(copy.errors.failed);
  });

  it("shows nothing when payouts are off on the server", async () => {
    vi.stubGlobal("fetch", fakeApi({
      "GET /api/payouts/account": () => json(503, { error: "not_configured" }),
      "GET /api/payouts/mine": () => json(503, { error: "not_configured" }),
    }));
    const { container } = await render(section());
    await settle();
    expect(container.textContent).toBe("");
  });

  for (const banner of ["done", "refresh"] as const) {
    it(`says so when Stripe sends the solver back with ?payouts=${banner}`, async () => {
      vi.stubGlobal("fetch", fakeApi({ "GET /api/payouts/account": () => json(200, { status: "pending", country: "US", requirementsDue: 1 }), "GET /api/payouts/mine": mine() }));
      const { container } = await render(section(), `/en/dashboard?payouts=${banner}`);
      await settle();
      expect(container.textContent).toContain(copy.banners[banner]);
      expect(container.textContent).toContain("1 item left to fill in.");
    });
  }
});
