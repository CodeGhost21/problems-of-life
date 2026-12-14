import type { NewCommunityProblem } from "../types";

export interface ProblemFields {
  title: string;
  body: string;
  /** Comma separated, as typed. */
  tags: string;
}

export type ProblemFieldErrors = Partial<Record<keyof ProblemFields, true>>;

/** The server's rules: title 8 to 140 characters, body 40 to 20,000, at most five tags. */
export function readProblemForm(fields: ProblemFields): { ok: true; problem: NewCommunityProblem } | { ok: false; errors: ProblemFieldErrors } {
  const title = fields.title.trim();
  const body = fields.body.trim();
  const tags = [...new Set(fields.tags.split(",").map((tag) => tag.trim()).filter(Boolean))];
  const errors: ProblemFieldErrors = {};
  if (title.length < 8 || title.length > 140) errors.title = true;
  if (body.length < 40 || body.length > 20_000) errors.body = true;
  if (tags.length > 5) errors.tags = true;
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, problem: { title, body, tags } };
}
