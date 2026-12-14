// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { render } from "@/shared/testing/render";
import { SiteFooterView } from "./SiteFooter";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("SiteFooter", () => {
  it("links to the Terms and the Privacy Policy", async () => {
    const { container } = await render(<SiteFooterView dict={en} locale="en" />);
    expect(container.querySelector("footer a[href='/en/terms']")?.textContent).toBe(en.legal.links.terms);
    expect(container.querySelector("footer a[href='/en/privacy']")?.textContent).toBe(en.legal.links.privacy);
  });
});
