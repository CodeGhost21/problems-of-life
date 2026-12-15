import { describe, expect, it } from "vitest";
import shared from "./find-cases.json";
import { find } from "./find";

// The same cases run in cli/tests/test_toolkit.py against the toolkit's search (cli/problemsoflife/search.py),
// so the site and an agent rank alike.
describe("find, on the cases shared with the agent toolkit", () => {
  for (const { query, titles } of shared.cases) {
    it(`ranks ${JSON.stringify(query)}`, () => {
      expect(find(shared.entries, query).map((e) => e.title)).toEqual(titles);
    });
  }
});
