import { describe, expect, it } from "vitest";
import type { Problem, UpcomingProblem } from "@/modules/problems";
import { summarize } from "./summarize";

const problem = (status: Problem["status"]) => ({ id: status, status }) as Problem;
const upcoming = (topic: UpcomingProblem["topic"]) => ({ id: topic, topic }) as UpcomingProblem;

describe("dashboard summary", () => {
  it("counts problems by status, zeros included", () => {
    expect(summarize([problem("open"), problem("open"), problem("proved")], [], []).byStatus).toEqual({ open: 2, proved: 1, refuted: 0 });
  });

  it("counts problems being stated per topic, in the topics' order, leaving empty topics out", () => {
    const summary = summarize([], [upcoming("chemistry"), upcoming("physics"), upcoming("chemistry")], [upcoming("physics")]);
    expect(summary.statedByTopic).toEqual([
      { topic: "physics", count: 1 },
      { topic: "chemistry", count: 2 },
    ]);
    expect(summary.stated).toBe(3);
    expect(summary.worth).toBe(1);
  });
});
