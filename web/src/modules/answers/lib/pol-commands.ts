// The pol commands the site shows (join page, problem pages, join.txt). Pure strings: safe anywhere.

export const polInstall = "uv tool install --upgrade problemsoflife";

export function polCommands(problemId = "<id>") {
  return {
    install: polInstall,
    setup: "pol setup --handle <your GitHub handle>",
    check: `pol check ${problemId} problem.totum.py --python python`,
    submit: `pol submit ${problemId} problem.totum.py`,
    status: "pol status <receipt>",
  };
}
