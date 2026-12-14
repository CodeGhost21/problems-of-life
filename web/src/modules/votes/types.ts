// Votes (docs/plans/growth.md in pol-golang-backend, section 2). Upvotes only: one per account per target.
export type VoteTarget = "problem" | "answer";

/** POST /api/votes answers with the target's new count and whether this account now votes for it. */
export interface VoteResult {
  id: string;
  votes: number;
  voted: boolean;
}
