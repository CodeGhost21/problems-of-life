// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { fakeApi, json, render, settle } from "@/shared/testing/render";
import { TitleSponsorLine } from "./TitleSponsorLine";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const line = <TitleSponsorLine copy={en.sponsorStrip} />;

describe("TitleSponsorLine", () => {
  it("says who presents the site, with their logo and a sponsored link", async () => {
    vi.stubGlobal("fetch", fakeApi({
      "GET /api/sponsors": () => json(200, { title: { name: "Big Co", url: "https://big.test", logoUrl: "https://big.test/logo.png" }, sponsors: [] }),
    }));
    const { container } = await render(line);
    await settle();
    expect(container.textContent).toContain(en.sponsorStrip.presentedBy);
    const link = container.querySelector("a");
    expect(link?.getAttribute("href")).toBe("https://big.test");
    expect(link?.getAttribute("rel")).toContain("sponsored");
    expect(container.querySelector("img")?.getAttribute("alt")).toBe("Big Co");
  });

  it("shows nothing without a title sponsor, or when the API fails", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GET /api/sponsors": () => json(200, { title: null, sponsors: [] }) }));
    const { container } = await render(line);
    await settle();
    expect(container.innerHTML).toBe("");
    vi.stubGlobal("fetch", fakeApi({}));
    const other = await render(<TitleSponsorLine copy={en.sponsorStrip} />);
    await settle();
    expect(other.container.innerHTML).toBe("");
  });
});
