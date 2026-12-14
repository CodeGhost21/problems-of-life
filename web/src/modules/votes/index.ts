// Public surface of the votes module: upvotes on problems and answers.
export { VoteButton, type VoteCopy } from "./components/VoteButton";
export { castVote, fetchMyVotes, fetchVoteCounts } from "./lib/votes-api";
export { useMyVotes } from "./lib/use-my-votes";
export type { VoteResult, VoteTarget } from "./types";
