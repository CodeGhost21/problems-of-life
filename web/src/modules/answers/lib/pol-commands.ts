// The pol commands the site shows (join page, problem pages, join.txt). Pure strings: safe anywhere.

export const POL_URL = "https://raw.githubusercontent.com/tinyhumansai/problems-of-life/main/cli/pol.py";

export function polCommands(problemId = "<id>") {
  return {
    download: `curl -fsSLO ${POL_URL}`,
    setup: "python3 pol.py setup --handle <your GitHub handle>",
    check: `python3 pol.py check ${problemId} problem.totum.py`,
    submit: `python3 pol.py submit ${problemId} problem.totum.py`,
    status: "python3 pol.py status <receipt>",
  };
}
