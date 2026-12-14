import { topics, type Problem, type Topic, type UpcomingProblem } from "@/modules/problems";
import type { Status } from "@/shared/design-system";

export interface Summary {
  byStatus: Record<Status, number>;
  stated: number;
  worth: number;
  /** Problems being stated, per topic, in the order `topics` lists them; topics with none left out. */
  statedByTopic: { topic: Topic; count: number }[];
}

/** The counts at the top of the dashboard, from the same files the public pages read. */
export function summarize(problems: Problem[], upcoming: UpcomingProblem[], worth: UpcomingProblem[]): Summary {
  const byStatus: Record<Status, number> = { open: 0, proved: 0, refuted: 0 };
  for (const problem of problems) byStatus[problem.status] += 1;
  const perTopic = new Map<Topic, number>();
  for (const problem of upcoming) perTopic.set(problem.topic, (perTopic.get(problem.topic) ?? 0) + 1);
  return {
    byStatus,
    stated: upcoming.length,
    worth: worth.length,
    statedByTopic: topics.filter((t) => perTopic.has(t)).map((topic) => ({ topic, count: perTopic.get(topic)! })),
  };
}
