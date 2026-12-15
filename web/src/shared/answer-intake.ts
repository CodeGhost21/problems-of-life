/**
 * How answers arrive: as pull requests (today) or with pol (once its server is live). One switch,
 * data/clean/answer-intake.json; the API reads it and sends it as `intake` in GET /api/catalog/site
 * (`useAnswerIntake()` in the problems module). judge-answer.yml reads the same file on main. Going live
 * is a reviewed one-line pull request that sets it to "pol".
 */
export type AnswerIntake = "pull-requests" | "pol";

/**
 * Whether pol may take an answer to a problem of this kind. One way in: until the switch says "pol",
 * real problems take answers only as pull requests, while pipeline tests (which never earn credit) take
 * pol answers, so pol can be tried end to end before it is announced.
 */
export function takesPolAnswers(kind: "problem" | "pipeline-test", intake: AnswerIntake): boolean {
  return intake === "pol" || kind === "pipeline-test";
}
