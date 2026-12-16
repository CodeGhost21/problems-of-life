import { describe, expect, it } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";

// The 1/ 2/ 3/ numbering belongs to the heading on the page. The title, the share title and the
// search-result title read `title`, so it stays plain.
describe("the numbered pages", () => {
  const pages = { submit: en.submit, formalize: en.formalize, problems: en.problems };
  for (const [name, page] of Object.entries(pages)) {
    it(`${name}: numbers the heading and keeps the title plain`, () => {
      expect(page.heading).toMatch(/^[123]\/ /);
      expect(page.title).not.toMatch(/^\d\//);
    });
  }
});
