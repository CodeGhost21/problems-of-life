// Proposed statements go through review. A published formalization links to the proof catalog.

export type ProposalStatus = "pending" | "approved" | "rejected";

export interface ProposedProblemSummary {
  /** "c-" and 12 hex digits. */
  id: string;
  title: string;
  tags: string[];
  author: { handle: string };
  votes: number;
  bountyCents: number;
  createdAt: string;
  status: ProposalStatus;
  qualityScore?: number | null;
  review?: {
    rubric?: Record<"clarity" | "scope" | "success" | "evidence" | "distinctness", number> | null;
    reasons?: string[];
  };
}

/** GET /api/problems/proposed/:id adds the Markdown body. */
export interface ProposedProblem extends ProposedProblemSummary {
  body: string;
  formalProblemId?: string;
}

/** POST /api/problems */
export interface NewProposedProblem {
  title: string;
  body: string;
  tags: string[];
  modelReview?: boolean;
}

/** Proposed problem ids keep this form after publication in the proof catalog. */
export const isProposedId = (id: string): boolean => /^c-[0-9a-f]+$/.test(id);

export type FormalizationTopic = "physics" | "chemistry" | "astronomy" | "quantum";
export type FormalizationStatus = "queued" | "invalid" | "checked" | "approved" | "rejected";

export interface Formalization {
  id: string;
  status: FormalizationStatus;
  theorem: string;
  statement: string;
  checkError: string;
  note: string;
  /** The site's pipeline rewrote this rejected or refused draft for its author and sent it again. */
  repaired: boolean;
}

export interface NewFormalization {
  program: string;
  scope: string;
  topic: FormalizationTopic;
}
