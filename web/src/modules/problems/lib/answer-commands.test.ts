import { describe, expect, it } from "vitest";
import { answerCommands, totumInstall } from "./answer-commands";

describe("answerCommands", () => {
  it("installs the totum release the judges pin", () => {
    expect(answerCommands("problem.totum.py", "0.4.0").install).toBe("python -m pip install totum==0.4.0");
    expect(totumInstall(" 0.4.0\n")).toBe("python -m pip install totum==0.4.0");
  });

  it("installs the latest release while the pin is not known", () => {
    expect(answerCommands("problem.totum.py").install).toBe("python -m pip install --upgrade totum");
    expect(totumInstall("")).toBe("python -m pip install --upgrade totum");
  });

  it("checks the problem's own file", () => {
    expect(answerCommands("problem.totum.py").check).toBe("totum --no-sorry --proofs proofs.json problem.totum.py");
  });
});
