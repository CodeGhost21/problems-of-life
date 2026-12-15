---
name: research-a-goal
description: Work toward a big goal (find a cure for cancer, a brain tumour treatment, a new drug, fusion, a room-temperature superconductor) one claim at a time, with totum checking each piece, open literature for what is known, and a private notebook, publishing to problemsoflife.xyz only when the person says so. Use when someone wants to research, attack or contribute to a large unsolved goal and the problemsoflife MCP tools are available.
metadata:
  version: "1"
---

# Research a goal

Follow the problems-of-life skill's rules: nothing is called checked unless `check_claim` passed
it, no goal is ever called reached, and nothing is sent without the person's yes.

1. `get_bounty` to see the goal's checkable pieces and what a pass would not show.
2. `start_goal` (private unless they ask for public).
3. Per piece: `search_literature` and `note`, then `find_laws`, a program, `check_claim` with the
   goal.
4. `goal_status` to report, and to resume next time.
5. Public, item by item: `check_answer` then `publish` (an answer), or `draft_problem` then
   `publish` (a new problem).

The full method is in `../problems-of-life/references/research-a-big-goal.md`.
