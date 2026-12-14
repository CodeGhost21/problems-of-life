// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { render } from "@/shared/testing/render";
import { legalIdentity } from "../lib/identity";
import { LegalDocument } from "./LegalDocument";
import { SignInTerms } from "./SignInTerms";

afterEach(() => {
  document.body.innerHTML = "";
});

const section = (root: HTMLElement, id: string) => root.querySelector<HTMLElement>(`section#${id}`)?.textContent ?? "";

describe("LegalDocument", () => {
  it("renders the Terms with the date, the operator, and the no-refund and misuse clauses", async () => {
    const { container } = await render(<LegalDocument copy={en.legal.terms} updated={en.legal.updated} locale="en" />);
    expect(container.querySelector("h1")?.textContent).toBe(en.legal.terms.title);
    expect(container.textContent).toContain("Last updated 14 December 2026.");
    expect(container.textContent).toContain("Tiny Human Intelligence Inc.");
    expect(section(container, "no-refunds")).toContain("final and non-refundable");
    expect(section(container, "misuse")).toContain("without refund and without notice");
    expect(section(container, "governing-law")).toContain("California");
    expect(container.querySelector(`a[href='mailto:${legalIdentity.email}']`)?.textContent).toBe(legalIdentity.email);
    for (const id of ["who", "accounts", "eligibility", "content", "acceptable-use", "bounties", "sponsorships", "tiny", "warranty", "liability", "indemnity", "termination", "changes", "contact"]) {
      expect(section(container, id), id).not.toBe("");
    }
    expect(container.textContent).not.toMatch(/\{\w+\}/);
  });

  it("says the title sponsor is one week, $5,000, paid once, with no refund for a week cut short", async () => {
    const { container } = await render(<LegalDocument copy={en.legal.terms} updated={en.legal.updated} locale="en" />);
    const sponsorships = section(container, "sponsorships");
    expect(sponsorships).toContain("It is one week, paid once up front by card or stablecoin, for $5,000. It does not renew");
    expect(sponsorships).not.toContain("$20,000");
    expect(sponsorships).not.toContain("one month");
    expect(section(container, "no-refunds")).toContain("a title week that is cut short");
  });

  it("renders the Privacy Policy with what is collected, what is public, and who processes it", async () => {
    const { container } = await render(<LegalDocument copy={en.legal.privacy} updated={en.legal.updated} locale="en" />);
    expect(container.querySelector("h1")?.textContent).toBe(en.legal.privacy.title);
    expect(container.textContent).toContain("Last updated 14 December 2026.");
    expect(section(container, "collect")).toContain("Stripe");
    expect(section(container, "processors")).toContain("Helius");
    for (const id of ["public", "no-ads", "retention", "rights", "children", "security", "changes", "contact"]) {
      expect(section(container, id), id).not.toBe("");
    }
    expect(container.querySelector(`a[href='mailto:${legalIdentity.email}']`)).not.toBeNull();
    expect(container.textContent).not.toMatch(/\{\w+\}/);
  });
});

describe("SignInTerms", () => {
  it("links to the Terms and the Privacy Policy", async () => {
    const { container } = await render(<SignInTerms copy={en.legal} locale="en" />);
    expect(container.querySelector("a[href='/en/terms']")?.textContent).toBe(en.legal.links.terms);
    expect(container.querySelector("a[href='/en/privacy']")?.textContent).toBe(en.legal.links.privacy);
    expect(container.textContent).not.toMatch(/\{\w+\}/);
  });
});
