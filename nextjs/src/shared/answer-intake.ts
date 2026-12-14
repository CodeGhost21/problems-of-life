import { readFileSync } from "node:fs";
import path from "node:path";
import { repoRoot } from "@/shared/repo-root";

// data/clean/ sits at the repo root, outside nextjs/, because the workflows read it too.
const intake = JSON.parse(readFileSync(path.join(repoRoot(), "data/clean/answer-intake.json"), "utf8")) as { via?: string };

/**
 * How answers arrive: as pull requests (today) or with pol (once its server is live). One switch,
 * data/clean/answer-intake.json, read here when the site is built; judge-answer.yml reads the same file
 * on main. Going live is a reviewed one-line pull request that sets it to "pol".
 */
export type AnswerIntake = "pull-requests" | "pol";

export const answerIntake: AnswerIntake = intake.via === "pol" ? "pol" : "pull-requests";

/**
 * Whether pol may take an answer to a problem of this kind. One way in: until the switch says "pol",
 * real problems take answers only as pull requests, while pipeline tests (which never earn credit) take
 * pol answers, so pol can be tried end to end before it is announced.
 */
export function takesPolAnswers(kind: "problem" | "pipeline-test", intake: AnswerIntake = answerIntake): boolean {
  return intake === "pol" || kind === "pipeline-test";
}
