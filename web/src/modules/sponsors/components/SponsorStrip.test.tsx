// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { fakeApi, gql, json, render, settle } from "@/shared/testing/render";
import { SponsorStrip } from "./SponsorStrip";
import { TitleSponsorLine } from "./TitleSponsorLine";

/** The SponsorList answer the layout reads. */
const listed = (sponsors: unknown) => gql({ sponsors });

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const strip = <SponsorStrip copy={en.sponsorStrip} locale="en" />;

describe("SponsorStrip", () => {
  it("lists sponsors with their links and logos, and a link to become one", async () => {
    vi.stubGlobal("fetch", fakeApi({
      "GQL SponsorList": () => listed({ title: { name: "Title Co", url: "https://title.test", logoUrl: null }, sponsors: [
        { name: "Acme", url: "https://acme.test", logoUrl: "https://acme.test/logo.png", plan: "sponsor" },
        { name: "Beta", url: "https://beta.test", logoUrl: null, plan: "sponsor" },
      ] }),
    }));
    const { container } = await render(strip);
    await settle();
    const links = [...container.querySelectorAll("a")];
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["https://acme.test", "https://beta.test", "/sponsor"]);
    expect(links[0].getAttribute("rel")).toContain("sponsored");
    expect(container.querySelector("img")?.getAttribute("alt")).toBe("Acme");
    expect(container.textContent).toContain("Beta");
    expect(container.textContent).toContain(en.sponsorStrip.become);
  });

  it("shows nothing while there are no sponsors", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GQL SponsorList": () => listed({ title: null, sponsors: [] }) }));
    const { container } = await render(strip);
    await settle();
    expect(container.innerHTML).toBe("");
  });

  it("shows nothing when the API fails or sponsorships are off", async () => {
    vi.stubGlobal("fetch", fakeApi({}));
    const first = await render(strip);
    await settle();
    expect(first.container.innerHTML).toBe("");
    vi.stubGlobal("fetch", fakeApi({ "GQL SponsorList": () => json(503, { error: "not_configured" }) }));
    const second = await render(strip);
    await settle();
    expect(second.container.innerHTML).toBe("");
  });

  it("drops a sponsor whose link is not https", async () => {
    vi.stubGlobal("fetch", fakeApi({
      "GQL SponsorList": () => listed({ title: null, sponsors: [{ name: "Bad", url: "javascript:alert(1)", logoUrl: "http://x.test/a.png", plan: "sponsor" }, { name: "Ok", url: "https://ok.test", logoUrl: null, plan: "sponsor" }] }),
    }));
    const { container } = await render(strip);
    await settle();
    expect(container.textContent).not.toContain("Bad");
    expect(container.querySelector("img")).toBeNull();
  });

  it("shares one request with the title sponsor's line", async () => {
    const fetch = fakeApi({ "GQL SponsorList": () => listed({ title: { name: "Big Co", url: "https://big.test", logoUrl: null }, sponsors: [{ name: "Acme", url: "https://acme.test", logoUrl: null, plan: "sponsor" }] }) });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(<><TitleSponsorLine copy={en.sponsorStrip} />{strip}</>);
    await settle();
    expect(container.textContent).toContain("Big Co");
    expect(container.textContent).toContain("Acme");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("shows nothing when the list comes back null", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GQL SponsorList": () => listed({ title: null, sponsors: null }) }));
    const { container } = await render(strip);
    await settle();
    expect(container.innerHTML).toBe("");
  });
});
