import { useMemo } from "react";
import type { Loaded } from "@/shared/api";
import {
  AnswerIntakeDocument,
  BountyDocument,
  CatalogProgramDocument,
  errorsUnder,
  fieldState,
  graphql,
  ProblemAnswersDocument,
  ProblemPageDocument,
  ProblemPointsDocument,
  ProblemProofsDocument,
  ProblemVotesDocument,
  useQuery,
  type ProblemPageQuery,
  type FieldError,
} from "@/shared/graphql";
import type { Problem } from "../types";
import { detailFromGraph, problemFromSummary, summaryFromGraph, type CatalogDetail } from "./catalog-api";

export interface ProblemPageData {
  detail: CatalogDetail;
  totumVersion: string;
  /** Every listed problem's title, state and pieces: the parent and the pieces are named with them. */
  others: Problem[];
}

/**
 * Everything /problems/:id shows, in one request (graphql/problem-page.graphql). The parts of the page
 * that ask on their own elsewhere (the program, proofs, answers, points, bounty and vote) find their
 * answers already kept: this primes each of their queries with its part of the page's answer.
 */
export function useProblemPage(id: string | null): [Loaded<ProblemPageData>, () => void] {
  const query = useQuery(ProblemPageDocument, id === null ? null : { id });
  const data = query.state.kind === "ready" ? query.state.data : null;

  // Before the page's parts render, so their first look finds the answer.
  useMemo(() => {
    if (data && id !== null) primeParts(id, data, query.errors);
  }, [data, id, query.errors]);

  const state = useMemo((): Loaded<ProblemPageData> => {
    const item = fieldState(query, (d) => d.catalogItem, "catalogItem");
    if (item.kind !== "ready") return item;
    if (!data) return { kind: "loading" };
    return {
      kind: "ready",
      data: {
        detail: detailFromGraph(item.data),
        totumVersion: data.catalogSite?.totumVersion ?? "",
        others: (data.catalog?.items ?? []).filter((s) => s.kind !== "stated").map((s) => problemFromSummary(summaryFromGraph(s))),
      },
    };
  }, [query, data]);
  return [state, query.reload];
}

function primeParts(id: string, data: ProblemPageQuery, errors: readonly FieldError[]) {
  if (data.catalogSite) graphql.prime(AnswerIntakeDocument, {}, { catalogSite: data.catalogSite });
  const item = data.catalogItem;
  if (!item || item.kind === "stated") return;
  const under = (field: string, as: string) => errorsUnder(errors, ["catalogItem", field], [as]);
  graphql.prime(CatalogProgramDocument, { id }, { catalogProgram: item.programFile }, under("programFile", "catalogProgram"));
  graphql.prime(ProblemPointsDocument, { id }, { problemPoints: item.points }, under("points", "problemPoints"));
  graphql.prime(BountyDocument, { problemId: id }, { bounty: item.bounty }, under("bounty", "bounty"));
  graphql.prime(ProblemVotesDocument, { id }, { catalogItem: { id: item.id, votes: item.votes } });
  graphql.prime(ProblemAnswersDocument, { id, limit: 50 }, { problemAnswers: item.answers }, under("answers", "problemAnswers"));
  graphql.prime(ProblemProofsDocument, { id }, { problemProofs: item.proofs }, under("proofs", "problemProofs"));
}
