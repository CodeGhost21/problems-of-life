import { describe, expect, it } from "vitest";
import { initTelemetry, optedOut, reportError } from "./telemetry";

describe("telemetry", () => {
  it("does nothing without keys", () => {
    expect(() => initTelemetry({})).not.toThrow();
    expect(() => reportError(new Error("x"))).not.toThrow();
  });

  it("honours Do Not Track and Global Privacy Control", () => {
    expect(optedOut({ doNotTrack: "1" } as Navigator)).toBe(true);
    expect(optedOut({ doNotTrack: null, globalPrivacyControl: true } as unknown as Navigator)).toBe(true);
    expect(optedOut({ doNotTrack: "0" } as Navigator)).toBe(false);
    expect(optedOut(undefined)).toBe(false);
  });
});
