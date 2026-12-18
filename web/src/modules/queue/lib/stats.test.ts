import { describe, expect, it } from "vitest";
import type { StatsCounts, StatsPerson } from "../types";
import { bucketDate, durationWords, nextSort, niceCeiling, passRate, peopleRows, percent, personRow, stackOrder, toneOf } from "./stats";

const counts = (over: Partial<StatsCounts> & Pick<StatsCounts, "kind">): StatsCounts => ({ sent: 0, outcomes: {}, repaired: 0, ...over });

const person = (handle: string, proposal: Record<string, number>, formalization: Record<string, number>, answer: Record<string, number>, repaired = 0): StatsPerson => {
  const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
  const kinds = [
    counts({ kind: "proposal", sent: sum(proposal), outcomes: proposal }),
    counts({ kind: "formalization", sent: sum(formalization), outcomes: formalization, repaired }),
    counts({ kind: "answer", sent: sum(answer), outcomes: answer }),
  ];
  return { handle, sent: kinds.reduce((a, k) => a + k.sent, 0), kinds };
};

describe("outcomes", () => {
  it("group every kind's words into pass, fail, invalid and waiting", () => {
    expect(["approved", "proved", "rejected", "not_proved", "invalid", "error", "waiting"].map(toneOf)).toEqual(["pass", "pass", "fail", "fail", "invalid", "invalid", "waiting"]);
  });

  it("stack decided ones from the baseline and waiting on top", () => {
    expect(stackOrder("proposal")).toEqual(["approved", "rejected", "waiting"]);
    expect(stackOrder("formalization")).toEqual(["approved", "rejected", "invalid", "waiting"]);
    expect(stackOrder("answer")).toEqual(["proved", "not_proved", "error", "waiting"]);
  });

  it("rate the passes among those decided, not among those sent", () => {
    expect(passRate(counts({ kind: "formalization", sent: 40, outcomes: { waiting: 4, approved: 12, rejected: 9, invalid: 15 } }))).toBeCloseTo(12 / 36);
    expect(passRate(counts({ kind: "answer", sent: 3, outcomes: { waiting: 3, proved: 0, not_proved: 0, error: 0 } }))).toBeNull();
    expect(passRate(counts({ kind: "proposal", sent: 0, outcomes: { waiting: 0, approved: 0, rejected: 0 } }))).toBeNull();
  });

  it("write shares as whole percentages", () => {
    expect(percent(0.3333, "en")).toBe("33%");
    expect(percent(0.001, "en")).toBe("<1%");
    expect(percent(0, "en")).toBe("0%");
    expect(percent(null, "en")).toBe("–");
  });
});

describe("decision times", () => {
  it("read in short words, in the largest unit that fits", () => {
    expect(durationWords(45, "en")).toBe("45 sec");
    expect(durationWords(12 * 60, "en")).toBe("12 min");
    expect(durationWords(5400, "en")).toBe("1.5 hr");
    expect(durationWords(2 * 3600, "en")).toBe("2 hr");
    expect(durationWords(86400, "en")).toBe("24 hr");
    expect(durationWords(3 * 86400, "en")).toBe("3 days");
    expect(durationWords(30 * 86400, "en")).toBe("30 days");
  });
});

describe("the chart", () => {
  it("tops its axis at a round number", () => {
    expect([0, 1, 3, 7, 10, 11, 48, 120, 900].map(niceCeiling)).toEqual([1, 1, 5, 10, 10, 20, 50, 200, 1000]);
  });

  it("names a bucket by its first day, or its month", () => {
    expect(bucketDate("2026-12-14", "week", "en")).toBe("Dec 14");
    expect(bucketDate("2026-12-01", "month", "en")).toBe("Dec 2026");
    expect(bucketDate("2026-12-18", "day", "en", true)).toBe("Dec 18, 2026");
  });
});

describe("people", () => {
  const people = [
    person("alice", { approved: 2, rejected: 1, waiting: 0 }, { approved: 1, rejected: 0, invalid: 2, waiting: 0 }, { proved: 0, not_proved: 0, error: 0, waiting: 0 }, 1),
    person("Bob", { approved: 0, rejected: 0, waiting: 0 }, { approved: 0, rejected: 0, invalid: 0, waiting: 0 }, { proved: 4, not_proved: 3, error: 1, waiting: 0 }),
    person("carol", { approved: 0, rejected: 0, waiting: 1 }, { approved: 0, rejected: 0, invalid: 0, waiting: 0 }, { proved: 0, not_proved: 0, error: 0, waiting: 0 }),
  ];
  const bySent = { column: "sent", descending: true } as const;

  it("sum a person's kinds, or show one", () => {
    expect(personRow(people[0]!, "all")).toEqual({ handle: "alice", sent: 6, pass: 3, fail: 1, invalid: 2, repaired: 1 });
    expect(personRow(people[0]!, "formalization")).toEqual({ handle: "alice", sent: 3, pass: 1, fail: 0, invalid: 2, repaired: 1 });
  });

  it("leave out who sent none of the kind, and search handles in any case", () => {
    expect(peopleRows(people, "answer", "", bySent).map((r) => r.handle)).toEqual(["Bob"]);
    expect(peopleRows(people, "all", "BO", bySent).map((r) => r.handle)).toEqual(["Bob"]);
    expect(peopleRows(people, "all", "  ", bySent)).toHaveLength(3);
  });

  it("sort by a column, ties by most sent then handle", () => {
    expect(peopleRows(people, "all", "", bySent).map((r) => r.handle)).toEqual(["Bob", "alice", "carol"]);
    expect(peopleRows(people, "all", "", { column: "pass", descending: true }).map((r) => r.handle)).toEqual(["Bob", "alice", "carol"]);
    expect(peopleRows(people, "all", "", { column: "invalid", descending: false }).map((r) => r.handle)).toEqual(["carol", "Bob", "alice"]);
    expect(peopleRows(people, "all", "", { column: "handle", descending: false }).map((r) => r.handle)).toEqual(["alice", "Bob", "carol"]);
  });

  it("flip a column clicked twice; a new number column starts from the most", () => {
    expect(nextSort(bySent, "sent")).toEqual({ column: "sent", descending: false });
    expect(nextSort(bySent, "repaired")).toEqual({ column: "repaired", descending: true });
    expect(nextSort(bySent, "handle")).toEqual({ column: "handle", descending: false });
  });
});
