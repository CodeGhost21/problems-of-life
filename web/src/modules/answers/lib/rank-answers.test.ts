import { describe, expect, it } from "vitest";
import type { AnswerRow } from "../types";
import { rankAnswers } from "./rank-answers";

const row = (seq: number, status: AnswerRow["status"], votes?: number, receivedAt = `2026-12-14T10:00:${String(seq).padStart(2, "0")}.000Z`): AnswerRow => ({
  seq, handle: "h", receivedAt, status, credit: null, provisional: false, ...(votes === undefined ? {} : { votes }),
});

describe("rankAnswers", () => {
  it("puts proved answers first, then more votes, then the earliest", () => {
    // The API sends newest first.
    const rows = [row(9, "not_proved", 1), row(8, "pending", 5), row(7, "proved", 0), row(6, "proved", 3), row(5, "not_proved", 1)];
    expect(rankAnswers(rows).map((r) => r.seq)).toEqual([6, 7, 8, 5, 9]);
  });

  it("counts a missing vote count as none, and leaves the input alone", () => {
    const rows = [row(2, "pending"), row(1, "pending", 1)];
    expect(rankAnswers(rows).map((r) => r.seq)).toEqual([1, 2]);
    expect(rows.map((r) => r.seq)).toEqual([2, 1]);
  });
});
