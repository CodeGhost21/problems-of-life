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

import { submittersIn } from "./top-submitters";

describe("submitters in a time range", () => {
  const now = Date.parse("2026-12-16T12:00:00Z");
  const row = (handle: string, createdAt: string, status = "approved") => ({ author: { handle }, status, createdAt });
  const rows = [row("a", "2026-12-16T10:00:00Z"), row("a", "2026-12-16T09:00:00Z"), row("b", "2026-12-14T09:00:00Z"), row("c", "2026-12-16T11:00:00Z", "pending"), row("d", "2026-11-01T00:00:00Z")];
  it("counts approved statements sent inside the range and ranks them", () => {
    expect(submittersIn(rows, "24h", now)).toEqual([{ handle: "a", problems: 2, points: 2 }]);
    expect(submittersIn(rows, "7d", now).map((r) => r.handle)).toEqual(["a", "b"]);
  });
});
