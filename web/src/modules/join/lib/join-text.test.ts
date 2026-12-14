import { describe, expect, it } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { guideCopy, stepCommands } from "./join-text";

// data/clean/answer-intake.json picks one way in: the guide must never show both.
describe("the guide shows one way to answer", () => {
  it("with pull requests: fork, pull request, the Action's verdict, and no pol", () => {
    const guide = guideCopy(en.join, "pull-requests");
    expect(guide.steps.map((s) => s.title)).toContain("Open a pull request");
    expect(JSON.stringify(stepCommands("pull-requests"))).not.toContain("pol.py");
  });

  it("with pol: pol's steps and commands, and no pull request to open", () => {
    const guide = guideCopy(en.join, "pol");
    expect(guide.steps.map((s) => s.title)).not.toContain("Open a pull request");
    expect(guide.steps).toHaveLength(6);
    const commands = stepCommands("pol");
    expect(commands[4]).toEqual([expect.stringContaining("cli/pol.py"), "python3 pol.py setup --handle <your GitHub handle>"]);
    expect(commands[5]).toEqual(["python3 pol.py check <id> problem.totum.py", "python3 pol.py submit <id> problem.totum.py"]);
    expect(commands[6]).toEqual(["python3 pol.py status <receipt>"]);
    // Every step with a command has text above it, and no command points past the last step.
    expect(Math.max(...Object.keys(commands).map(Number))).toBeLessThanOrEqual(guide.steps.length);
  });
});
