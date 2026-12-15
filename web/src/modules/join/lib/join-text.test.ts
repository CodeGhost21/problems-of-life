import { describe, expect, it } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import type { Problem } from "@/modules/problems";
import { guideCopy, joinText, stepCommands } from "./join-text";

// answer-intake.json (sent by the API) picks one way in: the guide must never show both.
describe("the guide shows one way to answer", () => {
  it("with pull requests: fork, pull request, the Action's verdict, and no pol", () => {
    const guide = guideCopy(en.join, "pull-requests");
    expect(guide.steps.map((s) => s.title)).toContain("Open a pull request");
    expect(stepCommands("pull-requests")[4]).toEqual([
      "totum --no-sorry --proofs proofs.json problems/<id>/problem.totum.py",
      "python -m totum.certificates proofs.json",
    ]);
  });

  it("with pol: pol's steps and commands, and no pull request to open", () => {
    const guide = guideCopy(en.join, "pol");
    expect(guide.steps.map((s) => s.title)).not.toContain("Open a pull request");
    expect(guide.steps).toHaveLength(6);
    const commands = stepCommands("pol");
    expect(commands[4]).toEqual(["uv tool install --upgrade problemsoflife", "pol setup --handle <your GitHub handle>"]);
    expect(commands[5]).toEqual(["pol check <id> problem.totum.py --python python", "pol submit <id> problem.totum.py"]);
    expect(commands[6]).toEqual(["pol status <receipt>"]);
    // Every step with a command has text above it, and no command points past the last step.
    expect(Math.max(...Object.keys(commands).map(Number))).toBeLessThanOrEqual(guide.steps.length);
  });
});

describe("join.txt", () => {
  const open = [{ id: "escape-for-good", title: "Escape for good", kind: "problem", theorem: "can_escape", status: "open" }] as Problem[];

  it("lists the open problems and installs the latest compatible verifier", () => {
    const text = joinText(en, "en", { intake: "pull-requests", open });
    expect(text).toContain("- escape-for-good: Escape for good");
    expect(text).toContain("problems/escape-for-good/problem.totum.py");
    expect(text).toContain("$ python -m pip install --upgrade totum");
  });

  it("says so when nothing is open", () => {
    expect(joinText(en, "en", { intake: "pol", open: [] })).toContain(en.problems.empty);
  });
});
