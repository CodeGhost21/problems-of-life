import { describe, expect, it } from "vitest";
import {
  bucketAllowed,
  matchPreset,
  parseDay,
  presetRange,
  rangeFromParams,
  rangeProblem,
  rangeToParams,
  spanDays,
  statsQuery,
  utcDay,
} from "./stats-range";

const today = "2026-12-18";

describe("presets", () => {
  it("end today and count both ends, so 30 days starts 29 days back as the API's default does", () => {
    expect(presetRange("7d", today)).toEqual({ from: "2026-12-12", to: today, bucket: null });
    expect(presetRange("30d", today)).toEqual({ from: "2026-11-19", to: today, bucket: null });
    expect(spanDays(presetRange("1y", today).from, today)).toBe(365);
    expect(presetRange("all", today).from).toBe("2024-12-18");
    expect(spanDays(presetRange("all", today).from, today)).toBe(731);
  });

  it("are recognised from a range whatever its bucket, and only when it ends today", () => {
    expect(matchPreset({ ...presetRange("90d", today), bucket: "week" }, today)).toBe("90d");
    expect(matchPreset({ from: "2026-11-19", to: "2026-12-17", bucket: null }, today)).toBeNull();
    expect(matchPreset({ from: "2026-12-01", to: today, bucket: null }, today)).toBeNull();
  });
});

describe("dates", () => {
  it("takes only real calendar days", () => {
    expect(parseDay("2026-02-28")).toBe("2026-02-28");
    expect(parseDay("2026-02-30")).toBeNull();
    expect(parseDay("2026-2-3")).toBeNull();
    expect(parseDay(null)).toBeNull();
    expect(utcDay(new Date("2026-12-18T23:59:59.000Z"))).toBe("2026-12-18");
  });

  it("says why the API would refuse a range", () => {
    expect(rangeProblem("2026-12-01", "2026-12-18")).toBeNull();
    expect(rangeProblem("", "2026-12-18")).toBe("badDate");
    expect(rangeProblem("2026-12-19", "2026-12-18")).toBe("backwards");
    expect(rangeProblem("2024-12-17", "2026-12-18")).toBe("tooLong");
    expect(rangeProblem("2024-12-18", "2026-12-18")).toBeNull();
  });

  it("allows days only up to 366 of them", () => {
    expect(bucketAllowed("day", { from: "2025-12-18", to: today })).toBe(true);
    expect(bucketAllowed("day", { from: "2025-12-17", to: today })).toBe(false);
    expect(bucketAllowed("month", { from: "2024-12-18", to: today })).toBe(true);
  });
});

describe("the address", () => {
  it("reads a shared range", () => {
    const params = new URLSearchParams("from=2026-10-01&to=2026-11-30&bucket=week&lang=fr");
    expect(rangeFromParams(params, today)).toEqual({ from: "2026-10-01", to: "2026-11-30", bucket: "week" });
  });

  it("falls back the way the API would", () => {
    expect(rangeFromParams(new URLSearchParams(), today)).toEqual({ from: "2026-11-19", to: today, bucket: null });
    expect(rangeFromParams(new URLSearchParams("to=2026-06-30"), today)).toEqual({ from: "2026-06-01", to: "2026-06-30", bucket: null });
    expect(rangeFromParams(new URLSearchParams("from=2026-12-20&to=2026-12-01"), today)).toEqual({ from: "2026-11-19", to: today, bucket: null });
    expect(rangeFromParams(new URLSearchParams("from=nope&bucket=year"), today)).toEqual({ from: "2026-11-19", to: today, bucket: null });
    expect(rangeFromParams(new URLSearchParams("from=2024-12-18&bucket=day"), today).bucket).toBeNull();
  });

  it("writes the range and keeps the language", () => {
    const next = rangeToParams({ from: "2026-12-01", to: today, bucket: "day" }, new URLSearchParams("lang=fr&bucket=week"));
    expect(next.toString()).toBe("lang=fr&bucket=day&from=2026-12-01&to=2026-12-18");
    expect(rangeToParams({ from: "2026-12-01", to: today, bucket: null }, next).get("bucket")).toBeNull();
    expect(rangeToParams({ from: "2026-12-01", to: today, bucket: null }, next).get("lang")).toBe("fr");
  });

  it("asks the API with the bucket only when one is chosen", () => {
    expect(statsQuery({ from: "2026-12-01", to: today, bucket: null })).toBe("from=2026-12-01&to=2026-12-18");
    expect(statsQuery({ from: "2026-12-01", to: today, bucket: "month" })).toBe("from=2026-12-01&to=2026-12-18&bucket=month");
  });
});
