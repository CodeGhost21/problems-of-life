import { getPublic, type ApiResult } from "@/shared/api";

// GET /api/stats/traffic (pol-golang-backend, docs/api.md). "mock" is sample numbers, not measured:
// the site must say so wherever it shows them.

export const trafficRanges = [30, 90] as const;
export type TrafficRange = (typeof trafficRanges)[number];

export interface TrafficDay {
  date: string;
  visitors: number;
  pageViews: number;
}

export interface TrafficReport {
  source: "mock" | "openpanel";
  days: TrafficDay[];
  totals: { visitors: number; pageViews: number };
  /** Percent against the days before; null when there were none. */
  change: { visitors: number | null; pageViews: number | null };
}

export function fetchTraffic(days: TrafficRange): Promise<ApiResult<TrafficReport>> {
  return getPublic<TrafficReport>(`/api/stats/traffic?days=${days}`);
}

/** Points for an SVG polyline: the values spread across width, scaled to height with max at the top. */
export function linePoints(values: number[], max: number, width: number, height: number): string {
  if (values.length === 0 || max <= 0) return "";
  const step = values.length > 1 ? width / (values.length - 1) : 0;
  return values.map((v, i) => `${round(i * step)},${round(height - (v / max) * height)}`).join(" ");
}

const round = (n: number) => Math.round(n * 10) / 10;
