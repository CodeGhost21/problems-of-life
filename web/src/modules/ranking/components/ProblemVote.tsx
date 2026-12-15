import { useMyVotes, VoteButton, type VoteCopy } from "@/modules/votes";
import { Skeleton } from "@/shared/design-system";
import { ProblemVotesDocument, useQuery } from "@/shared/graphql";

interface ProblemVoteProps {
  id: string;
  copy: VoteCopy;
  loginHref: string;
}

/**
 * The upvote on a listed problem's page, with its count (GraphQL catalogItem.votes). The problem page's
 * query primes it, so it asks nothing there.
 */
export function ProblemVote({ id, copy, loginHref }: ProblemVoteProps) {
  const { state } = useQuery(ProblemVotesDocument, { id });
  const voted = useMyVotes("problem");
  // The button's place, held while the ranking loads, so the title beside it does not jump.
  if (state.kind === "loading") return <Skeleton className="size-11 shrink-0" />;
  if (state.kind !== "ready") return null;
  const problem = state.data.catalogItem;
  if (!problem) return null;
  const isVoted = voted.has(id);
  return <VoteButton key={`${id}:${isVoted}`} target="problem" id={id} votes={problem.votes} voted={isVoted} copy={copy} loginHref={loginHref} />;
}
