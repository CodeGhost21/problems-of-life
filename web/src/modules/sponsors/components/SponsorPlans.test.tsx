// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { click, fakeApi, json, render, settle, type } from "@/shared/testing/render";
import { SponsorPlans } from "./SponsorPlans";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const byText = (root: HTMLElement, selector: string, text: string) =>
  [...root.querySelectorAll<HTMLElement>(selector)].find((el) => el.textContent?.trim() === text) ?? null;

const field = (root: HTMLElement, name: string) => root.querySelector(`[name=${name}]`);

describe("SponsorPlans", () => {
  it("starts on monthly prices, and shows yearly ones with three months free on request", async () => {
    const { container } = await render(<SponsorPlans copy={en.sponsor} locale="en" loginHref="/en/login" legal={en.legal} termsHref="/en/terms" redirect={vi.fn()} />);
    const pro = () => container.querySelector("[data-plan=pro]")!.textContent!;
    const max = () => container.querySelector("[data-plan=max]")!.textContent!;
    expect(byText(container, "button", en.sponsor.monthly)?.getAttribute("aria-pressed")).toBe("true");
    expect(container.querySelector("input[name=payWith][value=card]")).toHaveProperty("checked", true);
    expect(pro()).toContain("$1,000");
    expect(pro()).toContain("/ month");
    expect(max()).toContain("$5,000");
    expect(container.textContent).not.toContain("$9,000");
    expect(container.textContent).toContain(en.sponsor.cardFailing);

    await click(byText(container, "button", `${en.sponsor.annual}${en.sponsor.free}`));
    expect(pro()).toContain("$9,000");
    expect(pro()).toContain("/ year");
    expect(pro()).toContain("$750 a month, billed yearly");
    expect(max()).toContain("$45,000");
    expect(max()).toContain("$3,750 a month, billed yearly");
  });

  it("says payments are final and links to the Terms", async () => {
    const { container } = await render(<SponsorPlans copy={en.sponsor} locale="en" loginHref="/en/login" legal={en.legal} termsHref="/en/terms" redirect={vi.fn()} />);
    expect(container.textContent).toContain(en.legal.finalPayments);
    expect(container.querySelector("a[href='/en/terms']")?.textContent).toBe(en.legal.seeTerms);
  });

  it("pays in stablecoin only by the year, and says so", async () => {
    const { container } = await render(<SponsorPlans copy={en.sponsor} locale="en" loginHref="/en/login" legal={en.legal} termsHref="/en/terms" redirect={vi.fn()} />);
    await click(byText(container, "button", en.sponsor.monthly));
    await click(container.querySelector("input[name=payWith][value=stablecoin]"));
    expect(byText(container, "button", en.sponsor.monthly)?.hasAttribute("disabled")).toBe(true);
    expect(byText(container, "button", `${en.sponsor.annual}${en.sponsor.free}`)?.getAttribute("aria-pressed")).toBe("true");
    expect(container.textContent).toContain(en.sponsor.payWith.stablecoinNote);
    await click(container.querySelector("input[name=payWith][value=card]"));
    expect(byText(container, "button", en.sponsor.monthly)?.hasAttribute("disabled")).toBe(false);
    expect(byText(container, "button", `${en.sponsor.annual}${en.sponsor.free}`)?.getAttribute("aria-pressed")).toBe("true");
  });

  it("sends the chosen plan and details to checkout, then opens it", async () => {
    const redirect = vi.fn();
    const fetch = fakeApi({ "POST /api/sponsors/checkout": () => json(200, { url: "https://checkout.stripe.com/s" }) });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(<SponsorPlans copy={en.sponsor} locale="en" loginHref="/en/login" legal={en.legal} termsHref="/en/terms" redirect={redirect} />);
    await click(container.querySelector("input[name=payWith][value=stablecoin]"));
    await click(container.querySelector("input[name=plan][value=max]"));
    await type(field(container, "name"), "Acme Labs");
    await type(field(container, "url"), "https://acme.test");
    await click(container.querySelector("button[type=submit]"));
    await settle();
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({ plan: "max", interval: "year", payWith: "stablecoin", name: "Acme Labs", url: "https://acme.test" });
    expect(redirect).toHaveBeenCalledWith("https://checkout.stripe.com/s");
  });

  it("checks the fields before asking the server", async () => {
    const fetch = fakeApi({});
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(<SponsorPlans copy={en.sponsor} locale="en" loginHref="/en/login" legal={en.legal} termsHref="/en/terms" redirect={vi.fn()} />);
    await type(field(container, "name"), "A");
    await type(field(container, "url"), "http://acme.test");
    await type(field(container, "logoUrl"), "ftp://x");
    await click(container.querySelector("button[type=submit]"));
    expect(fetch).not.toHaveBeenCalled();
    expect(container.textContent).toContain(en.sponsor.errors.name);
    expect(container.textContent).toContain(en.sponsor.errors.url);
    expect(container.textContent).toContain(en.sponsor.errors.logoUrl);
    expect(field(container, "url")?.getAttribute("aria-invalid")).toBe("true");
  });

  it("links to sign-in when checkout needs an account", async () => {
    vi.stubGlobal("fetch", fakeApi({ "POST /api/sponsors/checkout": () => json(401, { error: "unauthorized" }) }));
    const { container } = await render(<SponsorPlans copy={en.sponsor} locale="en" loginHref="/en/login?next=%2Fen%2Fsponsor" legal={en.legal} termsHref="/en/terms" redirect={vi.fn()} />);
    await type(field(container, "name"), "Acme");
    await type(field(container, "url"), "https://acme.test");
    await click(container.querySelector("button[type=submit]"));
    await settle();
    expect(container.querySelector("a[href='/en/login?next=%2Fen%2Fsponsor']")?.textContent).toBe(en.sponsor.errors.signIn);
  });
});
