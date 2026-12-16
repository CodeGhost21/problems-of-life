// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { fakeApi, gql, render, settle } from "@/shared/testing/render";
import { HomeTitleSponsor } from "./HomeTitleSponsor";

/** The SponsorList answer the homepage reads. */
const listed = (sponsors: unknown) => gql({ sponsors });

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const pitch = <HomeTitleSponsor copy={en.sponsorStrip} locale="en" />;

describe("HomeTitleSponsor", () => {
  it("names the title sponsor in the site's own sentence, linked and marked sponsored", async () => {
    vi.stubGlobal("fetch", fakeApi({
      "GQL SponsorList": () => listed({ title: { name: "Big Co", url: "https://big.test", logoUrl: null }, sponsors: [] }),
    }));
    const { container } = await render(pitch);
    await settle();

    const [before] = en.sponsorStrip.homePitch.split("{name}");
    expect(container.textContent).toContain(before.trim());
    expect(container.textContent).toContain("Big Co");
    // The placeholder is filled, never shown.
    expect(container.textContent).not.toContain("{name}");

    const sponsorLink = container.querySelector('a[href="https://big.test"]');
    expect(sponsorLink?.getAttribute("rel")).toContain("sponsored");
    expect(sponsorLink?.getAttribute("target")).toBe("_blank");
  });

  it("offers the slot, so a reader can become the next sponsor", async () => {
    vi.stubGlobal("fetch", fakeApi({
      "GQL SponsorList": () => listed({ title: { name: "Big Co", url: "https://big.test", logoUrl: null }, sponsors: [] }),
    }));
    const { container } = await render(pitch);
    await settle();
    expect(container.textContent).toContain(en.sponsorStrip.become);
    expect(container.querySelector('a[href="/sponsor"]')).not.toBeNull();
  });

  it("shows nothing without a title sponsor, so the homepage holds no empty slot", async () => {
    vi.stubGlobal("fetch", fakeApi({ "GQL SponsorList": () => listed({ title: null, sponsors: [] }) }));
    const { container } = await render(pitch);
    await settle();
    expect(container.innerHTML).toBe("");
  });

  it("shows nothing when the API fails", async () => {
    vi.stubGlobal("fetch", fakeApi({}));
    const { container } = await render(pitch);
    await settle();
    expect(container.innerHTML).toBe("");
  });

  it("ignores a title sponsor whose link is not https", async () => {
    vi.stubGlobal("fetch", fakeApi({
      "GQL SponsorList": () => listed({ title: { name: "Sketchy", url: "javascript:alert(1)", logoUrl: null }, sponsors: [] }),
    }));
    const { container } = await render(pitch);
    await settle();
    expect(container.innerHTML).toBe("");
  });
});
