import { useMyVotes, VoteButton, type VoteCopy } from "@/modules/votes";
import { useApiData } from "@/shared/api";
import { fetchRanked } from "../lib/ranked-api";

interface ProblemVoteProps {
  id: string;
  copy: VoteCopy;
  loginHref: string;
}

/**
 * The upvote on a listed problem's page. The API has no per-problem vote count, so this reads it from
 * the Top ranking; a problem outside the top 50 shows no button rather than a wrong count.
 */
export function ProblemVote({ id, copy, loginHref }: ProblemVoteProps) {
  const [state] = useApiData(() => fetchRanked("top"), "top");
  const voted = useMyVotes("problem");
  if (state.kind !== "ready") return null;
  const problem = state.data.problems.find((p) => p.id === id);
  if (!problem) return null;
  const isVoted = voted.has(id);
  return <VoteButton key={`${id}:${isVoted}`} target="problem" id={id} votes={problem.votes} voted={isVoted} copy={copy} loginHref={loginHref} />;
}
