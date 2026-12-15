// Community statements go through review. A published formalization links to the proof catalog.

export type CommunityStatus = "pending" | "approved" | "rejected";

export interface CommunityProblemSummary {
  /** "c-" and 12 hex digits. */
  id: string;
  title: string;
  tags: string[];
  author: { handle: string };
  votes: number;
  bountyCents: number;
  createdAt: string;
  status: CommunityStatus;
  qualityScore?: number | null;
  review?: {
    rubric?: Record<"clarity" | "scope" | "success" | "evidence" | "distinctness", number> | null;
    reasons?: string[];
  };
}

/** GET /api/community/problems/:id adds the Markdown body. */
export interface CommunityProblem extends CommunityProblemSummary {
  body: string;
  formalProblemId?: string;
}

/** POST /api/community/problems */
export interface NewCommunityProblem {
  title: string;
  body: string;
  tags: string[];
  modelReview?: boolean;
}

/** Community ids keep this form after publication in the proof catalog. */
export const isCommunityId = (id: string): boolean => /^c-[0-9a-f]+$/.test(id);

export type FormalizationTopic = "physics" | "chemistry" | "astronomy" | "quantum";
export type FormalizationStatus = "queued" | "invalid" | "checked" | "approved" | "rejected";

export interface Formalization {
  id: string;
  status: FormalizationStatus;
  theorem: string;
  statement: string;
  checkError: string;
  note: string;
}

export interface NewFormalization {
  program: string;
  scope: string;
  topic: FormalizationTopic;
}
