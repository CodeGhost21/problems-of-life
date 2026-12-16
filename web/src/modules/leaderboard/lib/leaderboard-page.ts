import { useMemo, useState } from "react";
import type { LeaderboardSort, LeaderboardWindow } from "@/modules/answers";
import type { Tiers } from "@/modules/wallet";
import type { Loaded } from "@/shared/api";
import {
  AnswerIntakeDocument,
  errorsUnder,
  fieldState,
  graphql,
  LeaderboardPageDocument,
  LeaderboardRowsDocument,
  useQuery,
  type FieldError,
  type LeaderboardPageQuery,
} from "@/shared/graphql";
import { highlightsFromGraph, type Highlights } from "./highlights";

export interface LeaderboardPage {
  /** True until the page's query has answered: the table and the podium wait, so they ask nothing. */
  waiting: boolean;
  highlights: Loaded<Highlights>;
  tiers: Loaded<Tiers>;
  submitters: LeaderboardPageQuery["topProblemSubmitters"];
  formalizers: LeaderboardPageQuery["topFormalizers"];
  /** How answers arrive ("pol"), or null while unknown. */
  intake: string | null;
}

/**
 * What /leaderboard shows first, in one request (graphql/leaderboard-page.graphql): the table for the
 * sort and window it opened on, the podium for that window, the highlights, the TINY tiers and how
 * answers arrive. It primes the table's and the podium's own queries (LeaderboardRows) and
 * useAnswerIntake's, so they ask nothing; a tab that changes the sort or the window asks only for rows.
 */
export function useLeaderboardPage(sort: LeaderboardSort, window: LeaderboardWindow): LeaderboardPage {
  // The view the page opened on. Later tabs do not ask for the whole page again.
  const [first] = useState(() => ({ sort, window, byPoints: sort === "points" }));
  const query = useQuery(LeaderboardPageDocument, first);
  const data = query.state.kind === "ready" ? query.state.data : null;

  // Before the table and the podium look, in the same render, so their first look finds the answer.
  useMemo(() => {
    if (data) primeParts(first, data, query.errors);
  }, [data, first, query.errors]);

  const highlights = useMemo((): Loaded<Highlights> => {
    const h = fieldState(query, (d) => d.highlights, "highlights");
    return h.kind === "ready" ? { kind: "ready", data: highlightsFromGraph(h.data) } : h;
  }, [query]);

  const tiers = useMemo((): Loaded<Tiers> => {
    const t = fieldState(query, (d) => d.walletTiers, "walletTiers");
    if (t.kind !== "ready") return t;
    return { kind: "ready", data: { chain: t.data.chain === "evm" ? "evm" : "solana", token: t.data.token, tiers: t.data.tiers ?? [] } };
  }, [query]);

  return {
    waiting: query.state.kind === "loading", highlights, tiers, intake: data?.catalogSite?.intake ?? null,
    submitters: data?.topProblemSubmitters ?? null, formalizers: data?.topFormalizers ?? null,
  };
}

function primeParts(first: { sort: LeaderboardSort; window: LeaderboardWindow; byPoints: boolean }, data: LeaderboardPageQuery, errors: readonly FieldError[]) {
  const { sort, window, byPoints } = first;
  graphql.prime(LeaderboardRowsDocument, { sort, window }, { leaderboard: data.leaderboard }, errorsUnder(errors, ["leaderboard"], ["leaderboard"]));
  if (!byPoints) graphql.prime(LeaderboardRowsDocument, { sort: "points", window }, { leaderboard: data.podium ?? null }, errorsUnder(errors, ["podium"], ["leaderboard"]));
  if (data.catalogSite) graphql.prime(AnswerIntakeDocument, {}, { catalogSite: data.catalogSite });
}
