import intake from "@data/clean/answer-intake.json";

/**
 * How answers arrive: as pull requests (today) or with pol (once its server is live). One switch,
 * data/clean/answer-intake.json, read here when the site is built; judge-answer.yml reads the same file
 * on main. Going live is a reviewed one-line pull request that sets it to "pol".
 */
export type AnswerIntake = "pull-requests" | "pol";

export const answerIntake: AnswerIntake = intake.via === "pol" ? "pol" : "pull-requests";
