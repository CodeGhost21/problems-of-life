import { describe, expect, it } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { siteUrl } from "@/shared/site";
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
  const text = joinText(en, { totumVersion: "0.6.0" });

  it("installs the totum release the judges pin", () => {
    expect(text).toContain("$ python -m pip install totum==0.6.0\n");
    expect(stepCommands("0.6.0")[2]).toEqual(["python -m pip install totum==0.6.0"]);
  });

  it("says an answer is 1 to 32 files, not one file", () => {
    expect(text).toContain("An answer is 1 to 32 files");
    expect(text).not.toContain("An answer is one file");
  });

  it("points to the Formalize section of llms.txt for people who would rather formalize", () => {
    expect(text).toContain(`To formalize a problem instead of answering one, read "Formalize a problem" in ${siteUrl}/llms.txt.\n`);
    expect(text).not.toContain("{url}");
  });

  it("lists no problem and says how to search them, since there can be millions", () => {
    expect(text).toContain("Find a problem:");
    expect(text).toContain("pol problems --query");
    expect(text).toContain("/api/catalog?state=open");
    expect(text).not.toContain("file to change:");
  });
});
