import { describe, expect, it } from "vitest";
import { answerCommands, getTotumInstall } from "./answer-commands";

describe("answerCommands", () => {
  it("installs the release the API names", () => {
    expect(getTotumInstall("0.4.0")).toBe("pip install totum==0.4.0");
    expect(answerCommands("escape-for-good", "0.4.0").install).toBe("pip install totum==0.4.0");
  });

  it("checks the problem's own file", () => {
    expect(answerCommands("escape-for-good", "0.4.0").check).toBe("totum --no-sorry --proofs proofs.json problems/escape-for-good/problem.totum.py");
  });
});
