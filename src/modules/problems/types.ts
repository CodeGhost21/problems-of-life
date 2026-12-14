import type { Status } from "@/shared/design-system";

// One list each, in the order the filters and the sorts use them. The union types come from the
// lists, so adding a topic or a kind here is enough: `tsc` then asks for its dictionary label.
export const topics = ["physics", "chemistry", "astronomy", "quantum"] as const;
export type Topic = (typeof topics)[number];

export const kinds = ["problem", "pipeline-test"] as const;
export type Kind = (typeof kinds)[number];

/** A listed problem: one folder in problems/<id>/, the same files the GitHub Action checks. */
export interface Problem {
  id: string;
  title: string;
  topic: Topic;
  kind: Kind;
  status: Status;
  theorem: string;
  proves: string;
  doesNotProve: string;
  source: string;
  /** statement.txt: what a passing certificate must state, line for line. */
  statement: string;
  /** problem.chem.py as it is on the default branch. */
  program: string;
}

/** A problem waiting for a statement the verifier can check. Shown, never answerable. */
export interface UpcomingProblem {
  id: string;
  title: string;
  topic: Topic;
  summary: string;
  waitingOn: string;
  link: string;
  /** The heading it was listed under where it came from, e.g. "Condensed matter physics". */
  field?: string;
  /** Where it was taken from. Absent when we wrote it ourselves. */
  source?: string;
  /** The licence that source is under, so the page can credit it. */
  license?: string;
  /** The whole bullet, untruncated. The summary may be a first sentence; this never is. */
  detail?: string;
  /** Articles worth reading next, taken from the links in the bullet itself. */
  articles?: { title: string; url: string }[];
  /** The list it was read from, and the revision, so a reader can check what we read. */
  sourceUrl?: string;
  /** A Wikipedia revision id, or a litmas commit. */
  revision?: string | number;
  /** Library programs the problem names or would build on. Only on gaps read from litmas. */
  programs?: string[];
}
