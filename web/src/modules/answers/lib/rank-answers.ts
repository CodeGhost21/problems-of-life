import type { AnswerRow } from "../types";

/**
 * The order a problem's answers are shown in: proved first, then the most votes, then the earliest
 * received. The API sends them newest first; the ranking is the site's (growth plan, decisions).
 */
export function rankAnswers(rows: AnswerRow[]): AnswerRow[] {
  return [...rows].sort(
    (a, b) =>
      Number(b.status === "proved") - Number(a.status === "proved") ||
      (b.votes ?? 0) - (a.votes ?? 0) ||
      Date.parse(a.receivedAt) - Date.parse(b.receivedAt) ||
      a.seq - b.seq,
  );
}
