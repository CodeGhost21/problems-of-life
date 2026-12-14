import { describe, expect, it } from "vitest";
import { negotiateLocale } from "./negotiate";

describe("negotiateLocale", () => {
  it("takes the first language we speak, by exact tag or main part", () => {
    expect(negotiateLocale(["fr-CA", "en-GB", "de"])).toBe("en");
    expect(negotiateLocale(["EN"])).toBe("en");
  });

  it("falls back to the default when none match or none are given", () => {
    expect(negotiateLocale(["ja", "ar"])).toBe("en");
    expect(negotiateLocale([])).toBe("en");
  });
});
