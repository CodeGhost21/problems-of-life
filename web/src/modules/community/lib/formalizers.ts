import { getPublic, useApiData, type Loaded } from "@/shared/api";
import { loadQuery, ProfileDocument } from "@/shared/graphql";
import type { Submitter } from "./top-submitters";

/** Points for a formalization once it is published (docs/answer-protocol.md, section 9). */
export const POINTS_PER_FORMALIZATION = 10;

/** The people with the most published formalizations. Same row shape as the submitters: `problems` counts formalizations. */
export function topFormalizers(people: readonly { handle: string; formalized: number }[], limit = 5): Submitter[] {
  return people
    .filter((p) => p.formalized > 0)
    .map((p) => ({ handle: p.handle, problems: p.formalized, points: p.formalized * POINTS_PER_FORMALIZATION }))
    .sort((a, b) => b.problems - a.problems || a.handle.localeCompare(b.handle))
    .slice(0, limit);
}

interface BoardRow { handle: string; contributionPoints?: number }

/**
 * There is no formalizer ranking on the API. The leaderboard says who has contribution points; each of
 * those profiles says how many statements they formalized (`stats.formalized`).
 */
export function useTopFormalizers(): Loaded<Submitter[]> {
  const [state] = useApiData(async () => {
    const board = await getPublic<{ rows: BoardRow[] }>("/api/leaderboard?window=all");
    if (!board.ok) return board;
    const candidates = board.data.rows.filter((r) => (r.contributionPoints ?? 0) > 0).slice(0, 25);
    const people = await Promise.all(
      candidates.map(async (r) => {
        const result = await loadQuery(ProfileDocument, { handle: r.handle });
        return { handle: r.handle, formalized: (result.ok ? result.data.user?.stats?.formalized : 0) ?? 0 };
      }),
    );
    return { ok: true as const, data: topFormalizers(people) };
  }, "top-formalizers");
  return state;
}
