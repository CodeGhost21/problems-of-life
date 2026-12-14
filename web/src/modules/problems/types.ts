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
  /** problem.totum.py as it is on the default branch. */
  program: string;
  /**
   * Reductions (docs/reductions.md). `parent` is set on a piece: a smaller problem that fills one gap,
   * `gap`, of its parent's plan. `plan` is the parent's reduction.totum.py, `reduction` who wrote it,
   * and `children` the pieces, worked out from their `parent` fields. `pieces` counts them and how
   * many are proved. A problem with no plan has `plan: null` and no children.
   */
  parent: string | null;
  gap: string | null;
  plan: string | null;
  reduction: Reduction | null;
  children: string[];
  pieces: { total: number; proved: number };
}

/** Who broke a problem down, in which pull request, and when. From the parent's problem.json. */
export interface Reduction {
  by: string;
  pr: number | null;
  at: string | null;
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
  /** A Wikipedia revision id, or a totum commit. */
  revision?: string | number;
  /** Library programs the problem names or would build on. Only on gaps read from totum. */
  programs?: string[];
  /** What a person would get out of it, in plain words. Only on the hand-written ones. */
  goal?: string;
  /** The chemistry or physics claim underneath the headline. This is what would be checked. */
  claim?: string;
  /** Why the problem is worth anyone's time, with its numbers. */
  matters?: string;
  /** Where the claim stops. On these it marks the seam where chemistry ends and biology starts. */
  doesNotProve?: string;
  sources?: { label: string; url: string }[];
  /** Copy that repeats a claim near a disease, and waits for a person to sign it off. */
  needsApproval?: boolean;
}

/**
 * A big question the site pitches (data/clean/grand-bounties.json). It is shown only as the checkable
 * problems under it, its pieces: listed problems or problems being stated.
 */
export interface GrandBounty {
  id: string;
  title: string;
  tagline: string;
  pitch: string;
  /** What a proof of its pieces would not show. Shown with it, every time. */
  doesNotShow: string;
  topic: Topic;
  pieces: string[];
}
