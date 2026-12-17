import { useEffect, useMemo, useState } from "react";
import { useSession } from "@/modules/account";
import type { Loaded } from "@/shared/api";
import { BountyDocument, ProposedProblemPageDocument, errorsUnder, fieldState, graphql, useQuery, type ProposedProblemPageQuery } from "@/shared/graphql";
import type { ProposedProblem, ProposalStatus } from "../types";
import { fetchOwnProposedProblem } from "./proposals-api";

/** GraphQL's proposed problem as the module's: a tag list that came back null is empty. */
export function proposedFromGraph(problem: NonNullable<ProposedProblemPageQuery["proposedProblem"]>): ProposedProblem {
  return { ...problem, tags: problem.tags ?? [], status: problem.status as ProposalStatus, formalProblemId: problem.formalProblemId ?? undefined };
}

/**
 * /problems/proposed/:id in one request (graphql/proposed-page.graphql): the approved problem, and its bounty
 * handed to BountyPanel's query so the panel asks nothing. When the public read finds nothing, the
 * author may be looking at their pending problem: that one is asked over REST with the cookie.
 */
export function useProposedProblem(id: string): Loaded<ProposedProblem> {
  const session = useSession();
  const query = useQuery(ProposedProblemPageDocument, { id });
  const data = query.state.kind === "ready" ? query.state.data : null;

  // Before the panel renders, so its first look finds the answer.
  useMemo(() => {
    if (data) graphql.prime(BountyDocument, { problemId: id }, { bounty: data.bounty }, errorsUnder(query.errors, ["bounty"], ["bounty"]));
  }, [data, id, query.errors]);

  const item = fieldState(query, (d) => d.proposedProblem, "proposedProblem");
  // Old servers may not have the new persisted query until the backend deploy lands.
  const notFound = item.kind === "error" && item.error.kind === "http" &&
    (item.error.status === 404 || item.error.code === "persisted_query_not_found");
  const isAuthor = item.kind === "ready" && session.kind === "signed-in" &&
    session.user.login.toLowerCase() === item.data.author.handle.toLowerCase();
  const [own, setOwn] = useState<{ id: string; state: Loaded<ProposedProblem> } | null>(null);

  useEffect(() => {
    if (!notFound && !isAuthor) return;
    let live = true;
    fetchOwnProposedProblem(id).then((result) => {
      if (!live) return;
      const state: Loaded<ProposedProblem> = result.ok ? { kind: "ready", data: result.data }
        : result.error.kind === "not_configured" ? { kind: "off" }
        : { kind: "error", error: result.error };
      setOwn({ id, state });
    });
    return () => void (live = false);
  }, [notFound, isAuthor, id]);

  if (notFound) return own?.id === id ? own.state : { kind: "loading" };
  if (isAuthor && own?.id === id && own.state.kind === "ready") return own.state;
  return item.kind === "ready" ? { kind: "ready", data: proposedFromGraph(item.data) } : item;
}
