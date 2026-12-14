// Community problems (docs/plans/growth.md in pol-golang-backend, section 3). People submit them and
// an admin approves them. They have no verifier: they are for discussion, votes and bounties.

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
}

/** GET /api/community/problems/:id adds the Markdown body. */
export interface CommunityProblem extends CommunityProblemSummary {
  body: string;
}

/** POST /api/community/problems */
export interface NewCommunityProblem {
  title: string;
  body: string;
  tags: string[];
}

/** Community ids are "c-" and hex; repo problem ids never look like that. */
export const isCommunityId = (id: string): boolean => /^c-[0-9a-f]+$/.test(id);
