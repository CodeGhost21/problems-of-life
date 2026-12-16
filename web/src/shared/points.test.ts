import { describe, expect, it } from "vitest";
import en from "./i18n/dictionaries/en.json";
import { POINTS, plus } from "./points";

/**
 * team#88 asks for the point values to live in one place. They used to be written into the copy
 * twice, with nothing keeping the two in step. These tests fail if a figure is hard-coded back into
 * the dictionary, and pin the values to what the API awards.
 */
describe("points are stated in one place", () => {
  it("matches what the API awards", () => {
    // pol-golang-backend: StatementCreditPoints = 1, FormalizationCreditPoints = 10.
    // If the API changes, change these together or the site promises what it will not pay.
    expect(POINTS.submit).toBe(1);
    expect(POINTS.formalize).toBe(10);
  });

  it("renders a reward chip figure", () => {
    expect(plus(POINTS.formalize)).toBe("+10");
    expect(plus(POINTS.submit)).toBe("+1");
  });

  it("leaves every reward chip as a template, so no number lives in the copy", () => {
    expect(en.submit.reward.points).toBe("+{points}");
    expect(en.formalize.reward.points).toBe("+{points}");
    // The approved-proposal panel shows the same award and drifted to +20 once already.
    expect(en.proposed.formalization.reward.points).toBe("+{points}");
  });

  it("templates the leaderboard rule and fills it from POINTS", () => {
    const rule = en.leaderboard.pointsRule;
    expect(rule).toContain("{submit}");
    expect(rule).toContain("{formalize}");

    const shown = rule.replace("{submit}", String(POINTS.submit)).replace("{formalize}", String(POINTS.formalize));
    expect(shown).toContain("adds 1 point");
    expect(shown).toContain("formalization adds 10");
    expect(shown).not.toContain("{");
  });

  it("warns on the leaderboard that the model may change", () => {
    expect(en.leaderboard.modelMayChange).toMatch(/may change/i);
  });
});
