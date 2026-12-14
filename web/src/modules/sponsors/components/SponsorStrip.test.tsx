// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { fakeApi, json, render, settle } from "@/shared/testing/render";
import { SponsorStrip } from "./SponsorStrip";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const strip = <SponsorStrip copy={en.sponsorStrip} locale="en" />;

describe("SponsorStrip", () => {
  it("lists sponsors with their links and logos, and a link to become one", async () => {
    vi.stubGlobal("fetch", fakeApi({
      "GET /api/sponsors": () => json(200, { title: { name: "Title Co", url: "https://title.test", logoUrl: null }, sponsors: [
        { name: "Acme", url: "https://acme.test", logoUrl: "https://acme.test/logo.png", plan: "sponsor" },
        { name: "Beta", url: "https://beta.test", logoUrl: null, plan: "sponsor" },
      ] }),
    }));
    const { container } = await render(strip);
    await settle();
    const links = [...container.querySelectorAll("a")];
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["https://acme.test", "https://beta.test", "/en/sponsor"]);
    expect(links[0].getAttribute("rel")).toContain("sponsored");
    expect(container.querySelector("img")?.getAttribute("alt")).toBe("Acme");
    expect(container.textContent).toContain("Beta");
    expect(container.textContent).toContain(en.sponsorStrip.become);
  });

  it("shows nothing while there are no sponsors", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GET /api/sponsors": () => json(200, { title: null, sponsors: [] }) }));
    const { container } = await render(strip);
    await settle();
    expect(container.innerHTML).toBe("");
  });

  it("shows nothing when the API fails or sponsorships are off", async () => {
    vi.stubGlobal("fetch", fakeApi({}));
    const first = await render(strip);
    await settle();
    expect(first.container.innerHTML).toBe("");
    vi.stubGlobal("fetch", fakeApi({ "GET /api/sponsors": () => json(503, { error: "not_configured" }) }));
    const second = await render(strip);
    await settle();
    expect(second.container.innerHTML).toBe("");
  });

  it("drops a sponsor whose link is not https", async () => {
    vi.stubGlobal("fetch", fakeApi({
      "GET /api/sponsors": () => json(200, { title: null, sponsors: [{ name: "Bad", url: "javascript:alert(1)", logoUrl: "http://x.test/a.png", plan: "sponsor" }, { name: "Ok", url: "https://ok.test", logoUrl: null, plan: "sponsor" }] }),
    }));
    const { container } = await render(strip);
    await settle();
    expect(container.textContent).not.toContain("Bad");
    expect(container.querySelector("img")).toBeNull();
  });
});
