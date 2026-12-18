// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { click, fakeApi, gql, json, render, settle, type } from "@/shared/testing/render";
import type { PipelineStats, StatsCounts, StatsSeriesPoint } from "../types";
import { QueueStats } from "./QueueStats";

afterEach(() => {
  vi.unstubAllGlobals();
});

const today = "2026-12-18";

const proposal = (o: Partial<Record<"waiting" | "approved" | "rejected", number>> = {}) => ({ waiting: 0, approved: 0, rejected: 0, ...o });
const formalization = (o: Partial<Record<"waiting" | "approved" | "rejected" | "invalid", number>> = {}) => ({ waiting: 0, approved: 0, rejected: 0, invalid: 0, ...o });
const answer = (o: Partial<Record<"waiting" | "proved" | "not_proved" | "error", number>> = {}) => ({ waiting: 0, proved: 0, not_proved: 0, error: 0, ...o });
const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
const c = (kind: StatsCounts["kind"], outcomes: Record<string, number>, repaired = 0): StatsCounts => ({ kind, sent: sum(outcomes), outcomes, repaired });

const stats = (over: Partial<PipelineStats> = {}): PipelineStats => {
  const days = ["2026-12-16", "2026-12-17", "2026-12-18"];
  const series: StatsSeriesPoint[] = days.flatMap((start, i) => [
    { start, ...c("proposal", proposal({ approved: i, rejected: 1 })) },
    { start, ...c("formalization", formalization({ approved: 1, invalid: i }), i) },
    { start, ...c("answer", answer({ proved: i === 2 ? 2 : 0, waiting: 1 })) },
  ]);
  return {
    generatedAt: "2026-12-18T10:00:00.000Z",
    from: "2026-12-16",
    to: today,
    bucket: "day",
    kinds: [
      { ...c("proposal", proposal({ approved: 3, rejected: 3 })), decided: 6, medianDecisionSeconds: 7200, p90DecisionSeconds: 3 * 86400 },
      { ...c("formalization", formalization({ approved: 3, invalid: 3 }), 3), decided: 6, medianDecisionSeconds: 5400, p90DecisionSeconds: 86400 },
      { ...c("answer", answer({ proved: 2, waiting: 3 })), decided: 2, medianDecisionSeconds: null, p90DecisionSeconds: null },
    ],
    series,
    people: [
      { handle: "alice", sent: 5, kinds: [c("proposal", proposal({ approved: 3 })), c("formalization", formalization({ approved: 1, invalid: 1 }), 1), c("answer", answer())] },
      { handle: "bob", sent: 3, kinds: [c("proposal", proposal()), c("formalization", formalization()), c("answer", answer({ proved: 2, waiting: 1 }))] },
    ],
    peopleTotal: 2,
    unattributed: 4,
    ...over,
  };
};

/** The range a QueueStats query asked for, as the address writes it: from=&to=(&bucket=). */
const asked = (v: Record<string, unknown>) => `from=${v.from}&to=${v.to}${v.bucket ? `&bucket=${v.bucket}` : ""}`;

/** Answers GQL QueueStats by the range it asks for; anything else fails like a network error. */
const byRange = (answers: Record<string, () => Response | Promise<Response>>) => ({
  "GQL QueueStats": (_: unknown, v: Record<string, unknown>) => {
    const answer = answers[asked(v)];
    if (!answer) throw new TypeError(`no stats for ${asked(v)}`);
    return answer();
  },
});

const view = () => <QueueStats copy={en.queue} load={en.problems.load} locale="en" today={today} />;
const text = (el: Element | null) => el?.textContent ?? "";

it("shows totals, outcomes with their shares, repairs, decision times and the rate per kind", async () => {
  vi.stubGlobal("fetch", fakeApi(byRange({ "from=2026-12-16&to=2026-12-18": () => gql({ queueStats: stats() }) })));
  const { container, unmount } = await render(view(), "/queue?from=2026-12-16&to=2026-12-18");
  await settle();
  const formal = container.querySelector("[data-kind-totals='formalization']");
  expect(text(formal?.querySelector("[data-sent]") ?? null)).toBe("6");
  expect(text(formal?.querySelector("[data-rate]") ?? null)).toBe(`50% ${en.queue.stats.rate.formalization}`);
  expect(text(formal?.querySelector("[data-outcome='invalid']") ?? null)).toContain("50% of sent");
  expect(text(formal?.querySelector("[data-outcome='repaired']") ?? null)).toContain("3");
  expect(text(formal?.querySelector("[data-decision]") ?? null)).toContain("median 1.5 hr");
  expect(text(container.querySelector("[data-kind-totals='proposal'] [data-decision]"))).toContain("9 in 10 within 3 days");
  expect(text(container.querySelector("[data-kind-totals='answer'] [data-decision]"))).toContain(en.queue.stats.noDecisionTime);
  // The API picked the bucket, and the page says so.
  expect(text(container.querySelector("[data-stats-summary]"))).toContain("grouped by day (picked for the range)");
  unmount();
});

it("draws a stacked bar per bucket with its numbers in words, and the same numbers in a table", async () => {
  vi.stubGlobal("fetch", fakeApi(byRange({ "from=2026-12-16&to=2026-12-18": () => gql({ queueStats: stats() }) })));
  const { container, unmount } = await render(view(), "/queue?from=2026-12-16&to=2026-12-18");
  await settle();
  const chart = container.querySelector("[data-chart='formalization']")!;
  const bars = chart.querySelectorAll("[data-bar]");
  expect(bars).toHaveLength(3);
  expect(bars[2]!.getAttribute("aria-label")).toBe("Dec 18, 2026: 3 sent, Approved 1, Rejected 0, Refused by the check 2, Waiting 0, Repaired by the pipeline 2");
  expect(chart.querySelector("ul[aria-label='Outcome']")?.textContent).toContain("Refused by the check");
  const rows = [...chart.querySelectorAll("[data-chart-table] tbody tr")].map((r) => [...r.children].map((cell) => cell.textContent));
  expect(rows[2]).toEqual(["Dec 18, 2026", "3", "1", "0", "2", "0", "2"]);
  unmount();
});

it("lists people with links to their profiles, sorts, filters by kind and searches", async () => {
  vi.stubGlobal("fetch", fakeApi(byRange({ "from=2026-12-16&to=2026-12-18": () => gql({ queueStats: stats() }) })));
  const { container, unmount } = await render(view(), "/queue?from=2026-12-16&to=2026-12-18&lang=en");
  await settle();
  const people = () => [...container.querySelectorAll("[data-person]")].map((r) => r.getAttribute("data-person"));
  expect(people()).toEqual(["alice", "bob"]);
  expect(container.querySelector("[data-person='alice'] a")?.getAttribute("href")).toBe("/u/alice");
  expect(text(container.querySelector("[data-people-note]"))).toBe("2 handles sent something in this range. 4 more are counted above but under no handle: sent by the team or the site itself, or held back by screening.");

  await click(container.querySelector("[data-sort='handle']"));
  await click(container.querySelector("[data-sort='handle']"));
  expect(people()).toEqual(["bob", "alice"]);
  expect(container.querySelector("th[aria-sort='descending'] [data-sort='handle']")).not.toBeNull();

  await click(container.querySelector("[data-people-kind='answer']"));
  expect(people()).toEqual(["bob"]);
  expect(text(container.querySelector("[data-person='bob'] [data-column='pass']"))).toBe("2");
  expect(container.querySelector("[data-sort='repaired']")).toBeNull();

  await click(container.querySelector("[data-people-kind='all']"));
  await type(container.querySelector("input[name='handle']"), "ALI");
  expect(people()).toEqual(["alice"]);
  unmount();
});

it("asks for a preset, a bucket and a custom range, keeps them in the address and the last answer on screen", async () => {
  let answer: (r: Response) => void = () => {};
  const fetch = fakeApi(
    byRange({
      "from=2026-11-19&to=2026-12-18": () => gql({ queueStats: stats({ from: "2026-11-19" }) }),
      "from=2026-12-12&to=2026-12-18": () => new Promise<Response>((resolve) => (answer = resolve)),
      "from=2026-12-12&to=2026-12-18&bucket=week": () => gql({ queueStats: stats({ bucket: "week" }) }),
      "from=2026-12-01&to=2026-12-10&bucket=week": () => gql({ queueStats: stats({ bucket: "week" }) }),
    }),
  );
  vi.stubGlobal("fetch", fetch);
  const { container, unmount } = await render(view(), "/queue?lang=en");
  await settle();
  expect(container.querySelector("[data-preset='30d']")?.getAttribute("aria-pressed")).toBe("true");

  await click(container.querySelector("[data-preset='7d']"));
  await settle();
  // The 30 days stay on screen, marked as loading, until the 7 days come.
  expect(container.querySelector("[data-kind-totals='proposal']")).not.toBeNull();
  expect(container.querySelector("[aria-busy='true']")).not.toBeNull();
  expect(text(container.querySelector("[role='status']"))).toBe(en.queue.stats.range.loading);
  answer(gql({ queueStats: stats() }));
  await settle();
  expect(container.querySelector("[aria-busy='true']")).toBeNull();
  expect(container.querySelector("[data-preset='7d']")?.getAttribute("aria-pressed")).toBe("true");

  await click(container.querySelector("[data-bucket='week']"));
  await settle();
  expect(text(container.querySelector("[data-stats-summary]"))).toContain("grouped by week.");

  const dates = container.querySelectorAll("form input[type='date']");
  await type(dates[0]!, "2026-12-10");
  await type(dates[1]!, "2026-12-01");
  await click(container.querySelector("form button[type='submit']"));
  expect(text(container.querySelector("form [role='alert']"))).toBe(en.queue.stats.range.problems.backwards);
  await type(dates[0]!, "2026-12-01");
  await type(dates[1]!, "2026-12-10");
  await click(container.querySelector("form button[type='submit']"));
  await settle();
  // Each range is one persisted GraphQL query (GET ?id=), never the REST route.
  const urls = fetch.mock.calls.map(([url]) => new URL(String(url), "http://x"));
  expect(urls.every((u) => u.pathname === "/api/graphql" && u.searchParams.has("id") && !u.searchParams.has("query"))).toBe(true);
  expect(urls.map((u) => asked(JSON.parse(u.searchParams.get("variables") ?? "{}")))).toEqual([
    "from=2026-11-19&to=2026-12-18",
    "from=2026-12-12&to=2026-12-18",
    "from=2026-12-12&to=2026-12-18&bucket=week",
    "from=2026-12-01&to=2026-12-10&bucket=week",
  ]);
  expect(container.querySelector("[data-preset='7d']")?.getAttribute("aria-pressed")).toBe("false");
  unmount();
});

it("turns off days for a range over 366 days", async () => {
  vi.stubGlobal("fetch", fakeApi(byRange({ "from=2024-12-18&to=2026-12-18": () => gql({ queueStats: stats({ bucket: "month" }) }) })));
  const { container, unmount } = await render(view(), "/queue?from=2024-12-18&to=2026-12-18&bucket=day");
  await settle();
  expect((container.querySelector("[data-bucket='day']") as HTMLButtonElement).disabled).toBe(true);
  expect(container.querySelector("[data-preset='all']")?.getAttribute("aria-pressed")).toBe("true");
  unmount();
});

it("offers to try again when the stats do not load", async () => {
  vi.stubGlobal("fetch", fakeApi(byRange({ "from=2026-11-19&to=2026-12-18": () => json(500, { error: { code: "internal", message: "x" } }) })));
  const { container, unmount } = await render(view(), "/queue");
  await settle();
  expect(text(container.querySelector("[data-queue-stats] [role='alert']"))).toContain(en.problems.load.error);
  unmount();
});
