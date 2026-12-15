# New to AI agents

A coding agent is a program you talk to in plain words that can also use tools: read files, run
commands, search. Claude Code, Codex and Cursor are three. You install one, open it in a folder, and
type what you want.

This toolkit adds tools to such an agent. With it, the agent can:

- check a piece of chemistry or physics on your computer, with totum, and show you the program it ran;
- search the open problems on problemsoflife.xyz, totum's documentation, and open research papers;
- keep notes for a long piece of work in a folder on your computer;
- send an answer to the site, if you ask it to and say yes.

## Getting going

1. Install an agent. For example Claude Code: https://claude.com/claude-code
2. Install uv: https://docs.astral.sh/uv/getting-started/installation/
3. In a terminal: `uv tool install problemsoflife`, then `pol install`. It shows what it will change
   and asks first.
4. Open your agent in any folder and ask a question. See [your first question](first-question.md).

## What to expect

The agent will often say less than you hoped. That is on purpose. It says what was checked, what a
paper says, and what nobody knows, and it says what its answer does not show. For anything about your
health, it is not a doctor and will say so. In an emergency, call your local emergency number.
