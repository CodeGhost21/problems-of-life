import type { ProblemAnswersQuery, ProblemProofsQuery } from "@/shared/graphql";
import type { AnswerRow, ProblemAnswers, ProblemProofs, ProofRow } from "../types";

// GraphQL gives the REST routes' JSON with null for what REST leaves out, and null for an empty list.
// These put it back in the shapes the answers module has always used (types.ts).

type GraphAnswers = NonNullable<ProblemAnswersQuery["problemAnswers"]>;
type GraphProofs = NonNullable<ProblemProofsQuery["problemProofs"]>;

export function answersFromGraph(a: GraphAnswers): ProblemAnswers {
  return {
    problem: a.problem,
    state: a.state as ProblemAnswers["state"],
    firstProof: a.firstProof,
    counts: a.counts,
    answers: (a.answers ?? []).map(
      (row): AnswerRow => ({ ...row, status: row.status as AnswerRow["status"], credit: row.credit as AnswerRow["credit"] }),
    ),
    nextBefore: a.nextBefore,
  };
}

export function proofsFromGraph(p: GraphProofs): ProblemProofs {
  return {
    problem: p.problem,
    proofs: (p.proofs ?? []).map(
      (row): ProofRow => ({ ...row, credit: row.credit as ProofRow["credit"], files: row.files ?? undefined }),
    ),
  };
}
