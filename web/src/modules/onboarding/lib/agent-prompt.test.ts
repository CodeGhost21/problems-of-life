import { describe, expect, it } from "vitest";
import { agentPrompt, toolkitCommands } from "./agent-prompt";

describe("agent setup text", () => {
  it("puts the handle in the setup command and the prompt", () => {
    expect(toolkitCommands("ravi")[0]).toBe("uv tool install --upgrade problemsoflife");
    expect(toolkitCommands("ravi").at(-1)).toBe("pol setup --handle ravi");
    expect(agentPrompt("ravi")).toContain("My GitHub handle is ravi.");
  });

  it("points the agent at the pages written for agents and asks it to check with the person before sending", () => {
    const prompt = agentPrompt("ravi");
    expect(prompt).toContain("/join.txt");
    expect(prompt).toContain("/llms.txt");
    expect(prompt).toContain("Ask me before you send anything.");
  });
});
