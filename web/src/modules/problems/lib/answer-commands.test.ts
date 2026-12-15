import { describe, expect, it } from "vitest";
import { answerCommands } from "./answer-commands";

describe("answerCommands", () => {
  it("installs or upgrades totum from PyPI", () => {
    expect(answerCommands("problem.totum.py").install).toBe("python -m pip install --upgrade totum");
  });

  it("checks the problem's own file", () => {
    expect(answerCommands("problem.totum.py").check).toBe("totum --no-sorry --proofs proofs.json problem.totum.py");
  });
});
