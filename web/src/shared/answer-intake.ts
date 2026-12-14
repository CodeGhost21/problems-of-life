import { intake } from "virtual:repo-data";

/**
 * How answers arrive: as pull requests (today) or with pol (once its server is live). One switch,
 * data/clean/answer-intake.json, read when the site is built; judge-answer.yml reads the same file
 * on main. Going live is a reviewed one-line pull request that sets it to "pol".
 */
export type AnswerIntake = "pull-requests" | "pol";

export const answerIntake: AnswerIntake = (intake as { via?: string }).via === "pol" ? "pol" : "pull-requests";

/**
 * Whether pol may take an answer to a problem of this kind. One way in: until the switch says "pol",
 * real problems take answers only as pull requests, while pipeline tests (which never earn credit) take
 * pol answers, so pol can be tried end to end before it is announced.
 */
export function takesPolAnswers(kind: "problem" | "pipeline-test", intake: AnswerIntake = answerIntake): boolean {
  return intake === "pol" || kind === "pipeline-test";
}
