import { describe, expect, it } from "vitest";
import { ageOf } from "./top-submitters";

describe("age", () => {
  const now = Date.parse("2026-12-15T12:00:00Z");
  it("says how long ago in the reader's language", () => {
    expect(ageOf("2026-12-15T09:00:00Z", "en", now)).toBe("3 hours ago");
    expect(ageOf("2026-12-13T12:00:00Z", "en", now)).toBe("2 days ago");
    expect(ageOf("2026-12-15T11:59:30Z", "en", now)).toBe("now");
  });
});
