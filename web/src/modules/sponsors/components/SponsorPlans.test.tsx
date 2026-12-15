// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { click, fakeApi, gql, json, render, settle, type } from "@/shared/testing/render";
import { SponsorPlans } from "./SponsorPlans";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const byText = (root: HTMLElement, selector: string, text: string) =>
  [...root.querySelectorAll<HTMLElement>(selector)].find((el) => el.textContent?.trim() === text) ?? null;

const field = (root: HTMLElement, name: string) => root.querySelector(`[name=${name}]`);

/** The SponsorTitleSlot answer. */
const slot = (titleSlot: unknown) => gql({ titleSlot });
const free = { available: true, availableFrom: null, priceCents: 2_000_000 };
const plansView = (redirect = vi.fn(), loginHref = "/login") => (
  <SponsorPlans copy={en.sponsor} legal={en.legal} locale="en" loginHref={loginHref} termsHref="/terms" redirect={redirect} />
);
const annual = (root: HTMLElement) => byText(root, "button", `${en.sponsor.annual}${en.sponsor.free}`);
const titleCard = (root: HTMLElement) => root.querySelector<HTMLElement>("[data-plan=title]")!;

describe("SponsorPlans", () => {
  it("starts on card and monthly prices, and shows yearly ones with three months free on request", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GQL SponsorTitleSlot": () => slot(free) }));
    const { container } = await render(plansView());
    const sponsor = () => container.querySelector("[data-plan=sponsor]")!.textContent!;
    expect(byText(container, "button", en.sponsor.monthly)?.getAttribute("aria-pressed")).toBe("true");
    expect(container.querySelector("input[name=payWith][value=card]")).toHaveProperty("checked", true);
    expect(sponsor()).toContain("$1,000");
    expect(sponsor()).toContain("/ month");
    expect(container.textContent).not.toContain("Max");

    await click(annual(container));
    expect(sponsor()).toContain("$9,000");
    expect(sponsor()).toContain("$750 a month, billed yearly");
  });

  /** A 30 day report whose last `views.length` days have these page views, and none before. */
  const report = (views: number[], source = "openpanel") => {
    const days = [...Array<number>(30 - views.length).fill(0), ...views].map((pageViews, i) => ({ date: `day-${i}`, visitors: 0, pageViews }));
    return { source, days, totals: { visitors: 0, pageViews: views.reduce((a, b) => a + b, 0) }, change: { visitors: null, pageViews: null } };
  };
  const show = async (traffic: unknown) => {
    vi.stubGlobal("fetch", fakeApi({ "GQL SponsorTitleSlot": () => slot(free), "GQL SponsorPage": () => gql({ stats: null, traffic }) }));
    const { container } = await render(plansView());
    await settle();
    return container;
  };

  it("shows the CPM of each plan from measured page views: the title by its week, the sponsor by the month", async () => {
    const container = await show(report([...Array<number>(23).fill(10_000), ...Array<number>(7).fill(20_000)]));
    const sponsor = () => container.querySelector("[data-plan=sponsor]")!.textContent!;
    expect(titleCard(container).textContent).toContain("$35.71 CPM");
    expect(titleCard(container).textContent).toContain("from 140,000 in the last 7 days");
    expect(sponsor()).toContain("$2.70 CPM");
    expect(sponsor()).toContain("from 370,000 in the last 30 days");
    await click(annual(container));
    expect(sponsor()).toContain("$2.03 CPM");
  });

  it("projects a week and a month from the days measured so far, and says it is an estimate", async () => {
    const container = await show(report([748]));
    const sponsor = container.querySelector("[data-plan=sponsor]")!.textContent!;
    expect(titleCard(container).textContent).toContain("$954.93 CPM");
    expect(titleCard(container).textContent).toContain("Estimate: 5,236 in 7 days");
    expect(sponsor).toContain("$44.56 CPM");
    expect(sponsor).toContain("Estimate: 22,440 in 30 days");
  });

  it("counts a day with no views once measuring has started", async () => {
    const container = await show(report([7000, 0, 0, 0, 0, 0, 0, 0]));
    expect(container.querySelector("[data-plan=title] [data-cpm]")).toBeNull();
    expect(container.querySelector("[data-plan=sponsor]")!.textContent).toContain("Estimate: 26,250 in 30 days");
  });

  it("shows no CPM for sample numbers or before any page view", async () => {
    for (const traffic of [report([400_000], "mock"), report([])]) {
      const container = await show(traffic);
      expect(container.querySelector("[data-cpm]")).toBeNull();
      document.body.innerHTML = "";
    }
  });

  it("lets stablecoin pay by the month", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GQL SponsorTitleSlot": () => slot(free) }));
    const { container } = await render(plansView());
    await click(container.querySelector("input[name=payWith][value=stablecoin]"));
    expect(byText(container, "button", en.sponsor.monthly)?.hasAttribute("disabled")).toBe(false);
    expect(byText(container, "button", en.sponsor.monthly)?.getAttribute("aria-pressed")).toBe("true");
    expect(container.textContent).toContain(en.sponsor.payWith.stablecoinNote);
  });

  it("shows the title sponsor as available, and books it for a week", async () => {
    const redirect = vi.fn();
    const fetch = fakeApi({
      "GQL SponsorTitleSlot": () => slot(free),
      "POST /api/sponsors/checkout": () => json(200, { url: "https://checkout.stripe.com/t" }),
    });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(plansView(redirect));
    await settle();
    expect(titleCard(container).textContent).toContain(en.sponsor.titleSponsor.pitch);
    expect(titleCard(container).textContent).toContain(en.sponsor.titleSponsor.available);
    expect(titleCard(container).textContent).toContain("$5,000");
    expect(titleCard(container).textContent).toContain("$5,000 a week");
    expect(titleCard(container).textContent).not.toContain("$20,000");
    await click(annual(container));
    await click(container.querySelector("input[name=plan][value=title]"));
    await type(field(container, "name"), "Big Co");
    await type(field(container, "url"), "https://big.test");
    await click(container.querySelector("button[type=submit]"));
    await settle();
    const post = fetch.mock.calls.find((call) => call[1]?.method === "POST");
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ plan: "title", interval: "week", payWith: "card", name: "Big Co", url: "https://big.test" });
    expect(redirect).toHaveBeenCalledWith("https://checkout.stripe.com/t");
  });

  it("says until when the title slot is booked, and does not offer it", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GQL SponsorTitleSlot": () => slot({ available: false, availableFrom: "2027-01-14T12:00:00.000Z", priceCents: 2_000_000 }) }));
    const { container } = await render(plansView());
    await settle();
    expect(titleCard(container).textContent).toContain(en.sponsor.titleSponsor.booked.replace("{date}", "14 January 2027"));
    expect(container.querySelector("input[name=plan][value=title]")?.hasAttribute("disabled")).toBe(true);
  });

  it("explains a 409 when someone books the title slot first", async () => {
    let asked = 0;
    const fetch = fakeApi({
      "GQL SponsorTitleSlot": () => slot(++asked === 1 ? free : { available: false, availableFrom: null, priceCents: 2_000_000 }),
      "POST /api/sponsors/checkout": () => json(409, { error: "title_taken", message: "Taken.", availableFrom: null }),
    });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(plansView());
    await settle();
    await click(container.querySelector("input[name=plan][value=title]"));
    await type(field(container, "name"), "Big Co");
    await type(field(container, "url"), "https://big.test");
    await click(container.querySelector("button[type=submit]"));
    await settle();
    expect(container.textContent).toContain(en.sponsor.errors.titleTaken);
    // The slot is asked again, not read from a kept answer, and the card says it is taken.
    expect(asked).toBe(2);
    expect(titleCard(container).textContent).toContain(en.sponsor.titleSponsor.pending);
  });

  it("sends the sponsor plan with stablecoin by the year", async () => {
    const redirect = vi.fn();
    const fetch = fakeApi({
      "GQL SponsorTitleSlot": () => slot(free),
      "POST /api/sponsors/checkout": () => json(200, { url: "https://checkout.stripe.com/s" }),
    });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(plansView(redirect));
    await click(container.querySelector("input[name=payWith][value=stablecoin]"));
    await click(annual(container));
    await type(field(container, "name"), "Acme Labs");
    await type(field(container, "url"), "https://acme.test");
    await click(container.querySelector("button[type=submit]"));
    await settle();
    const post = fetch.mock.calls.find((call) => call[1]?.method === "POST");
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ plan: "sponsor", interval: "year", payWith: "stablecoin", name: "Acme Labs", url: "https://acme.test" });
  });

  it("says payments are final and links to the Terms", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GQL SponsorTitleSlot": () => slot(free) }));
    const { container } = await render(plansView());
    expect(container.textContent).toContain(en.legal.finalPayments);
    expect(container.querySelector("a[href='/terms']")?.textContent).toBe(en.legal.seeTerms);
  });

  it("checks the fields before asking the server", async () => {
    const fetch = fakeApi({ "GQL SponsorTitleSlot": () => slot(free) });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(plansView());
    await type(field(container, "name"), "A");
    await type(field(container, "url"), "http://acme.test");
    await type(field(container, "logoUrl"), "ftp://x");
    await click(container.querySelector("button[type=submit]"));
    expect(fetch.mock.calls.some((call) => call[1]?.method === "POST")).toBe(false);
    expect(container.textContent).toContain(en.sponsor.errors.name);
    expect(container.textContent).toContain(en.sponsor.errors.url);
    expect(field(container, "url")?.getAttribute("aria-invalid")).toBe("true");
  });

  it("links to sign-in when checkout needs an account", async () => {
    vi.stubGlobal("fetch", fakeApi({
      "GQL SponsorTitleSlot": () => slot(free),
      "POST /api/sponsors/checkout": () => json(401, { error: "unauthorized" }),
    }));
    const { container } = await render(plansView(vi.fn(), "/login?next=%2Fsponsor"));
    await type(field(container, "name"), "Acme");
    await type(field(container, "url"), "https://acme.test");
    await click(container.querySelector("button[type=submit]"));
    await settle();
    expect(container.querySelector("a[href='/login?next=%2Fsponsor']")?.textContent).toBe(en.sponsor.errors.signIn);
  });
});
