// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { click, fakeApi, gql, json, loadingView, neverAnswers, render, settle, type } from "@/shared/testing/render";
import { BountyPanel } from "./BountyPanel";
import type { BountyCopy } from "../types";

const copy: BountyCopy = {
  title: "Bounty",
  total: "In the pool",
  none: "No bounty yet.",
  funders: "Funded by",
  amount: "Amount in US dollars",
  add: "Add bounty",
  adding: "Opening checkout…",
  range: "Enter between {min} and {max}.",
  signIn: "Sign in to add a bounty",
  failed: "Checkout did not open. Try again.",
  unavailable: "The bounty could not be loaded just now.",
  note: "Paid by card or stablecoin through Stripe.",
};

const pool = { problemId: "p", totalCents: 150_000, funders: [{ handle: "ravi", amountCents: 100_000, at: "2026-12-14T10:00:00.000Z" }, { handle: "ana", amountCents: 50_000, at: "2026-12-14T11:00:00.000Z" }] };

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const legal = { finalPayments: "All payments are final and non-refundable.", seeTerms: "See the Terms." };

const panel = (redirect = vi.fn()) => (
  <BountyPanel problemId="p" locale="en" copy={copy} legal={legal} loginHref="/login" termsHref="/terms" redirect={redirect} />
);

describe("BountyPanel", () => {
  it("says payments are final and links to the Terms", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GQL Bounty": (_init, variables) => gql({ bounty: variables.problemId === "p" ? pool : null }) }));
    const { container } = await render(panel());
    await settle();
    expect(container.textContent).toContain(legal.finalPayments);
    expect(container.querySelector("a[href='/terms']")?.textContent).toBe(legal.seeTerms);
  });

  it("shows the pool and who funded it", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GQL Bounty": (_init, variables) => gql({ bounty: variables.problemId === "p" ? pool : null }) }));
    const { container } = await render(panel());
    await settle();
    expect(container.textContent).toContain("$1,500");
    expect(container.textContent).toContain("@ravi");
    expect(container.textContent).toContain("$500");
  });

  it("hides itself when bounties are not configured", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GQL Bounty": () => gql({ bounty: null }, [[["bounty"], "not_configured"]]) }));
    const { container } = await render(panel());
    await settle();
    expect(container.textContent).toBe("");
  });

  it("says so in a line when the API cannot be reached", async () => {
    vi.stubGlobal("fetch", fakeApi({}));
    const { container } = await render(panel());
    await settle();
    expect(container.textContent).toContain(copy.unavailable);
    expect(container.querySelector("form")).toBeNull();
  });

  it("refuses an amount out of range without asking the server", async () => {
    const fetch = fakeApi({ "GQL Bounty": (_init, variables) => gql({ bounty: variables.problemId === "p" ? pool : null }) });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(panel());
    await settle();
    await type(container.querySelector("input"), "4");
    await click(container.querySelector("button[type=submit]"));
    expect(container.textContent).toContain("Enter between $5 and $100,000.");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("opens Stripe Checkout at the address the server returns", async () => {
    const redirect = vi.fn();
    const fetch = fakeApi({
      "GQL Bounty": (_init, variables) => gql({ bounty: variables.problemId === "p" ? pool : null }),
      "POST /api/bounties/checkout": () => json(200, { url: "https://checkout.stripe.com/c/pay/cs_1" }),
    });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(panel(redirect));
    await settle();
    await type(container.querySelector("input"), "25");
    await click(container.querySelector("button[type=submit]"));
    await settle();
    expect(JSON.parse(String(fetch.mock.calls[1][1]?.body))).toEqual({ problemId: "p", amountCents: 2500 });
    expect(redirect).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/cs_1");
  });

  it("never follows an address that is not https", async () => {
    const redirect = vi.fn();
    vi.stubGlobal("fetch", fakeApi({
      "GQL Bounty": (_init, variables) => gql({ bounty: variables.problemId === "p" ? pool : null }),
      "POST /api/bounties/checkout": () => json(200, { url: "javascript:alert(1)" }),
    }));
    const { container } = await render(panel(redirect));
    await settle();
    await type(container.querySelector("input"), "25");
    await click(container.querySelector("button[type=submit]"));
    await settle();
    expect(redirect).not.toHaveBeenCalled();
    expect(container.textContent).toContain(copy.failed);
  });

  it("links to sign-in when the checkout needs an account", async () => {
    vi.stubGlobal("fetch", fakeApi({
      "GQL Bounty": (_init, variables) => gql({ bounty: variables.problemId === "p" ? pool : null }),
      "POST /api/bounties/checkout": () => json(401, { error: "unauthorized" }),
    }));
    const { container } = await render(panel());
    await settle();
    await type(container.querySelector("input"), "25");
    await click(container.querySelector("button[type=submit]"));
    await settle();
    expect(container.querySelector("a[href='/login']")?.textContent).toBe(copy.signIn);
  });
});

describe("BountyPanel while it loads", () => {
  it("keeps the panel's box and heading, with skeletons for the pool and the form", async () => {
    vi.stubGlobal("fetch", neverAnswers());
    const { container } = await render(<BountyPanel problemId="p" locale="en" copy={copy} legal={legal} loginHref="/login" termsHref="/terms" />);
    const view = loadingView(container);
    expect(container.querySelector("section h2")?.textContent).toBe(copy.title);
    expect(view.skeletons).toBeGreaterThan(3);
    expect(view.status).toBe(copy.title);
    expect(view.statusHidden).toBe(true);
    expect(container.querySelector("form")).toBeNull();
  });
});
