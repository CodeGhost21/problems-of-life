// The pol commands the site shows (join page, problem pages, join.txt). Pure strings: safe anywhere.

export const POL_URL = "https://raw.githubusercontent.com/tinyhumansai/problems-of-life/main/cli/pol.py";

export function polCommands(problemId = "<id>") {
  return {
    download: `curl -fsSLO ${POL_URL}`,
    setup: "python3 pol.py setup --handle <your GitHub handle>",
    check: `python3 pol.py check ${problemId} problem.chem.py`,
    submit: `python3 pol.py submit ${problemId} problem.chem.py`,
    status: "python3 pol.py status <receipt>",
  };
}

/** Commands under each step of the join page's pol section, by step number (1-based). */
export function polStepCommands(): Record<number, string[]> {
  const c = polCommands();
  return { 1: [c.download], 2: [c.setup], 3: [c.check, c.submit], 4: [c.status] };
}
