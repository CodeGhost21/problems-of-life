import { describe, expect, it } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import type { Problem } from "@/modules/problems";
import { guideCopy, joinText, stepCommands } from "./join-text";

describe("the guide", () => {
  it("sends answers with pol: its steps and commands, and no pull request to open", () => {
    const guide = guideCopy(en.join);
    expect(guide.steps.map((s) => s.title)).not.toContain("Open a pull request");
    expect(guide.steps).toHaveLength(6);
    const commands = stepCommands();
    expect(commands[4]).toEqual(["uv tool install --upgrade problemsoflife", "pol setup --handle <your GitHub handle>"]);
    expect(commands[5]).toEqual(["pol check <id> problem.totum.py --python python", "pol submit <id> problem.totum.py"]);
    expect(commands[6]).toEqual(["pol status <receipt>"]);
    // Every step with a command has text above it, and no command points past the last step.
    expect(Math.max(...Object.keys(commands).map(Number))).toBeLessThanOrEqual(guide.steps.length);
  });

  it("never mentions a pull request or a fork", () => {
    const text = JSON.stringify(guideCopy(en.join)).toLowerCase();
    expect(text).not.toContain("pull request");
    expect(text).not.toContain("fork the");
  });
});

describe("join.txt", () => {
  const open = [{ id: "escape-for-good", title: "Escape for good", kind: "problem", theorem: "can_escape", status: "open" }] as Problem[];

  it("lists the open problems and installs the latest compatible verifier", () => {
    const text = joinText(en, "en", { open });
    expect(text).toContain("- escape-for-good: Escape for good");
    expect(text).toContain("problems/escape-for-good/problem.totum.py");
    expect(text).toContain("$ python -m pip install --upgrade totum");
  });

  it("says so when nothing is open", () => {
    expect(joinText(en, "en", { open: [] })).toContain(en.problems.empty);
  });
});
