import { grand } from "virtual:repo-data";
import type { GrandBounty, Problem, UpcomingProblem } from "../types";
import { getProblems, getUpcomingProblems } from "./get-problems";

/** Every grand bounty, in the order the data file gives. */
export function getGrandBounties(): GrandBounty[] {
  return grand.bounties as GrandBounty[];
}

export type GrandPiece =
  | { id: string; kind: "listed"; title: string; status: Problem["status"] }
  | { id: string; kind: "stated"; title: string; status: "stated" };

export interface GrandBountyView extends GrandBounty {
  /** Its pieces, found: an id that is no longer listed or stated is left out. */
  found: GrandPiece[];
  proved: number;
  /** Money backers put on its listed pieces, from the API; null until it answers. */
  poolCents: number | null;
}

/**
 * A grand bounty with its pieces looked up. `pools` maps problem ids to the money on them (the ranked
 * API's bountyCents); leave it out while the API has not answered.
 */
export function viewGrandBounty(
  bounty: GrandBounty,
  pools?: Map<string, number>,
  listed: Problem[] = getProblems(),
  stated: UpcomingProblem[] = getUpcomingProblems(),
): GrandBountyView {
  const byId = new Map<string, GrandPiece>();
  for (const s of stated) byId.set(s.id, { id: s.id, kind: "stated", title: s.title, status: "stated" });
  for (const p of listed) byId.set(p.id, { id: p.id, kind: "listed", title: p.title, status: p.status });
  const found = bounty.pieces.map((id) => byId.get(id)).filter((piece): piece is GrandPiece => !!piece);
  const proved = found.filter((piece) => piece.status === "proved").length;
  const poolCents = pools ? found.reduce((sum, piece) => sum + (pools.get(piece.id) ?? 0), 0) : null;
  return { ...bounty, found, proved, poolCents };
}
