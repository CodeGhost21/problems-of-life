import { describe, expect, it } from "vitest";
import { nextStep, previousStep, stepFromParam } from "./steps";

describe("onboarding steps", () => {
  it("reads a known step and falls back to the first for anything else", () => {
    expect(stepFromParam("wallet")).toBe("wallet");
    expect(stepFromParam("nope")).toBe("welcome");
    expect(stepFromParam(null)).toBe("welcome");
  });

  it("walks forward and back, and stops at both ends", () => {
    expect(nextStep("welcome")).toBe("agent");
    expect(nextStep("start")).toBeNull();
    expect(previousStep("agent")).toBe("welcome");
    expect(previousStep("welcome")).toBeNull();
  });
});
