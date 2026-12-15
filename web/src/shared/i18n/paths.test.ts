import { describe, expect, it } from "vitest";
import { localeFromSearch, localePath } from "./paths";

describe("locale paths", () => {
  it("leave the default language without a prefix or a query", () => {
    expect(localePath("en", "/")).toBe("/");
    expect(localePath("en", "/problems?sort=top#x")).toBe("/problems?sort=top#x");
  });

  it("read the language from ?lang= and ignore one we do not speak", () => {
    expect(localeFromSearch("?lang=en")).toBe("en");
    expect(localeFromSearch("?lang=xx")).toBeNull();
    expect(localeFromSearch("")).toBeNull();
  });
});
