import type { Loaded } from "@/shared/api";
import {
  fieldState,
  SponsorListDocument,
  SponsorPageDocument,
  SponsorTitleSlotDocument,
  TrafficRangeDocument,
  useQuery,
  type SponsorListQuery,
  type SponsorPageQuery,
} from "@/shared/graphql";
import { adViews, type AdViews } from "./pricing";
import type { Sponsor, SponsorList, TitleSlot, SiteStats } from "../types";
import type { TrafficRange, TrafficReport } from "./traffic";

// The sponsors module's reads, all GraphQL (graphql/*.graphql here).

/** The range /sponsor opens on: its traffic comes in the page's one query with the numbers. */
export const pageDays: TrafficRange = 30;

/** The sponsor list changes when someone pays: a few minutes old is fine. */
const sponsorsTtl = 5 * 60_000;

/** GraphQL's sponsor list as the module's: lists that came back null are empty. */
export function sponsorListFromGraph(list: NonNullable<SponsorListQuery["sponsors"]>): SponsorList {
  return { title: list.title, sponsors: (list.sponsors ?? []).map((s) => ({ ...s, plan: s.plan as Sponsor["plan"] })) };
}

/** GraphQL's traffic report as the module's. */
export function trafficFromGraph(report: NonNullable<SponsorPageQuery["traffic"]>): TrafficReport {
  return { ...report, source: report.source as TrafficReport["source"], days: report.days ?? [] };
}

function mapped<T, U>(state: Loaded<T>, map: (data: T) => U): Loaded<U> {
  return state.kind === "ready" ? { kind: "ready", data: map(state.data) } : state;
}

/**
 * The title sponsor and the others, for the layout. SponsorStrip and TitleSponsorLine ask the same
 * question with the same (no) variables, so every page makes one request for both.
 */
export function useSponsorList(): Loaded<SponsorList> {
  const query = useQuery(SponsorListDocument, {}, { ttl: sponsorsTtl });
  return mapped(fieldState(query, (d) => d.sponsors, "sponsors"), sponsorListFromGraph);
}

/** Whether the title slot is free. Never kept: the server answers it no-store. */
export function useTitleSlot(): [Loaded<TitleSlot>, () => void] {
  const query = useQuery(SponsorTitleSlotDocument, {}, { ttl: 0 });
  return [fieldState(query, (d) => d.titleSlot, "titleSlot"), query.reload];
}

/** The site's numbers, from the sponsor page's query (shared with the traffic for the opening range). */
export function useSiteStats(): Loaded<SiteStats> {
  return fieldState(useQuery(SponsorPageDocument, { days: pageDays }), (d) => d.stats, "stats");
}

/**
 * Page views for the title sponsor's week and the Sponsor plan's month, for their CPM, from the 30 days
 * measured. Null while loading, when the API fails, and for sample numbers: a price is never worked out
 * from made-up traffic.
 */
export function useAdViews(): { week: AdViews | null; month: AdViews | null } {
  const state = fieldState(useQuery(SponsorPageDocument, { days: pageDays }), (d) => d.traffic, "traffic");
  if (state.kind !== "ready" || state.data.source !== "openpanel") return { week: null, month: null };
  const days = state.data.days ?? [];
  return { week: adViews(days, 7), month: adViews(days, pageDays) };
}

/** The traffic for `days`: the opening range from the page's query, another range on its own. */
export function useTraffic(days: TrafficRange): Loaded<TrafficReport> {
  const page = useQuery(SponsorPageDocument, days === pageDays ? { days } : null);
  const other = useQuery(TrafficRangeDocument, days === pageDays ? null : { days });
  const state = days === pageDays ? fieldState(page, (d) => d.traffic, "traffic") : fieldState(other, (d) => d.traffic, "traffic");
  return mapped(state, trafficFromGraph);
}
