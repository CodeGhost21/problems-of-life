/**
 * What each contribution is worth, in one place.
 *
 * These mirror what the API awards, in pol-golang-backend:
 *
 *     store.StatementCreditPoints     = 1
 *     store.FormalizationCreditPoints = 10   (team#88)
 *
 * Anything that shows a figure to a contributor reads it from here, so the site cannot promise one
 * number in one place and a different one somewhere else. That is the defect team#88 describes: the
 * figure used to be written into the copy twice, with nothing keeping the two in step.
 *
 * This file does NOT decide awards; the API does. A value here is a promise the API has to keep, so
 * never change one without changing the API in the same breath, and recalculate credit already
 * granted at the old value (team#86).
 *
 * The first proof is deliberately absent. Under the live scoring model each problem carries its own
 * reviewed impact budget, so there is no single figure to put here. team#88 proposes a flat 20 for
 * solving; that is a change to the budget model, not a constant, and is not settled.
 */
export const POINTS = {
  /** An approved problem statement. */
  submit: 1,
  /** A published formalization of a community statement. */
  formalize: 10,
} as const;

/** The figure as a reward chip shows it, e.g. "+10". */
export const plus = (points: number) => `+${points}`;
