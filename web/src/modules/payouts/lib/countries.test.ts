import { describe, expect, it } from "vitest";
import { payoutCountries } from "./countries";

describe("payoutCountries", () => {
  it("puts the United States first, then the rest by their name in the reader's language", () => {
    const en = payoutCountries("en");
    expect(en[0]).toEqual({ code: "US", name: "United States" });
    const rest = en.slice(1).map((c) => c.name);
    expect(rest).toEqual([...rest].sort((a, b) => a.localeCompare(b, "en")));
    expect(en.find((c) => c.code === "DE")?.name).toBe("Germany");
    expect(payoutCountries("de").find((c) => c.code === "DE")?.name).toBe("Deutschland");
  });

  it("lists each country once, by its two-letter code", () => {
    const codes = payoutCountries("en").map((c) => c.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes.every((c) => /^[A-Z]{2}$/.test(c))).toBe(true);
    expect(codes).toContain("GB");
  });
});
