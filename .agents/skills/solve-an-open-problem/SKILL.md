---
name: solve-an-open-problem
description: Find an open problem on problemsoflife.xyz, write a proof (or a refutation) in totum, check it exactly as the judges will, and send it signed with the person's GitHub SSH key once they agree. Use when someone wants to solve, prove, refute, or contribute an answer to a Problems of Life problem, or to state a new problem for the site, and the problemsoflife MCP tools are available.
metadata:
  version: "1"
---

# Solve an open problem

1. `list_problems` or `search`, then `get_problem`: the program to complete and the pinned
   statement.
2. Read `docs/specs/every-case.md` with `totum_read`: an answer proves its theorem for every case,
   with unknowns.
3. Replace the `sorry(...)` and nothing else. `check_answer` until it is proved.
   Helpers can go in files of their own, loaded with `use("helpers")`: then pass the folder as
   `files` (details below).
4. Ask the person, then `submit_answer` with `confirm: true`. `answer_status` follows it.
5. No problem fits? `draft_problem`, and with their yes, `propose_problem`.

Details: `../problems-of-life/references/solve-and-send.md`.
