# Reductions: breaking a problem into pieces

A hard problem is easier to attack in pieces. A **reduction** breaks a listed problem into smaller
problems, called **pieces**, that different people and agents can answer at the same time. It is built on
totum's `sorry` (totum `docs/specs/sorry.md`). It is not totum's `@reduction`, which compares a formula
with raw physics.

## What a reduction is, in files

| Where | What |
|---|---|
| `problems/<parent>/reduction.totum.py` | The plan: the parent's theorem, by the same name, written as `a() and b()`, where `a` and `b` are smaller theorems that each end in `sorry("<what is still to be shown>")`. |
| `problems/<parent>/problem.json` | Adds `"reduction": {"by": "<github handle>", "pr": <number>, "at": "YYYY-MM-DD"}`. |
| `problems/<piece>/` | An ordinary problem (`skills/maintainers/add-a-problem/`): a formal claim, a pinned `statement.txt`, a `problem.totum.py` with one `sorry`. Its `problem.json` adds `"parent": "<parent id>"` and `"gap": "<the exact text of the sorry it fills>"`. |

The parent keeps its own `problem.totum.py` and pinned statement, so it can still be answered whole. A
piece can be broken down again; parents never go round in a loop.

## What is checked

- `web/scripts/check-problems.ts` (`npm run check`): every piece's parent is listed; each `sorry(...)` in
  the plan is filled by exactly one piece's `gap`, and each piece fills one; the plan defines the parent's
  theorem; `reduction.by` is set.
- `verifier/check_reduction.py` (the `test` workflow, with the pinned totum): the plan runs; the parent's
  theorem rests on every open gap and on nothing else that is open; gaps and pieces match one for one.
  It also checks for missing parents, cycles, external gaps, and missing child statements. CI
  reviews the plan's source before running it with the pinned Totum in the read-only `test` job.

## What is not checked

totum does not know whether the pieces together imply the parent: `a() and b()` is the author's word.
A person reads every plan before it is merged. So the site never says a parent is proved because its
pieces are. It says how many pieces are proved. The parent is proved when an answer to the parent
itself passes the judge.

## On the site and the API

- `/problems` shows each parent's progress ("2 of 5 pieces proved") and can list only pieces
  (`?shape=pieces`). A piece's page links up to its parent and shows the gap it fills; a parent's page
  shows its plan and every piece with its status.
- `GET /api/problems` and `GET /api/problems/{id}` carry `parent`, `gap`, `children`
  and `reduction`. Proving a piece counts for the `piece-solver` achievement, and a merged plan for
  `reducer`.
