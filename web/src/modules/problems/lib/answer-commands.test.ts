import { describe, expect, it } from "vitest";
import { answerCommands, getTotumInstall } from "./answer-commands";

describe("answerCommands", () => {
  it("installs the release the API names", () => {
    expect(getTotumInstall("0.4.0")).toBe("pip install totum==0.4.0");
    expect(answerCommands("problem.totum.py", "0.4.0").install).toBe("pip install totum==0.4.0");
  });

  it("checks the problem's own file", () => {
    expect(answerCommands("problem.totum.py", "0.4.0").check).toBe("totum --no-sorry --proofs proofs.json problem.totum.py");
  });
});
