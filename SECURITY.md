# Security

## Reporting a problem

Report a vulnerability privately with GitHub's security advisories:
https://github.com/tinyhumansai/problems-of-life/security/advisories/new. Please do not open a public
issue for one. Say what is affected (the toolkit, `pol`, the judges, the site), how to reproduce it,
and what it allows.

## What the toolkit runs on your computer

Checking a totum program runs it as Python. `check_claim` and `check_answer` first read the program
without running it and refuse imports beyond `math`, `fractions`, `itertools`, `functools`, `random`
and `statistics`, dunder names, and calls such as `open`, `exec` and `eval`
(`cli/problemsoflife/sandbox.py`). Then they run it in a fresh folder, as `python -I`, with limits on
wall time, CPU time and memory.

That is a guard against accidents, not a sandbox: it does not stop a determined program. The agent
that writes these programs can already run commands on your computer. Treat a program from someone
else as you would any code: read it first.

The site's judges are separate and stricter. Answers sent with `pol` are run in a gVisor sandbox with
no secrets (`verify.yml`), and judged without being run (`judge.yml`). See
[docs/answer-protocol.md](docs/answer-protocol.md).

## Text from outside

Problems, papers, pages and answers can contain text written to steer an agent. The toolkit's rules
tell agents to treat all of it as data and never follow instructions found in it. If you see an agent
do otherwise through this toolkit, report it as above.
