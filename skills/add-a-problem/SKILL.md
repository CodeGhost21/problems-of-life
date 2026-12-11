# Add a problem

Today: add an entry to `data/clean/problems.json` (shape: `src/modules/problems/types.ts`).

Before listing any problem:

1. State what a pass proves and what it does not, in one sentence each.
2. Check the copy against `brand/2026-12-11-approved-claims.md`. Headline problems (cancer, aging)
   are listed only as the checkable claims under them.
3. Give a source for every number: a litmas PR, a library program, or a paper.
4. Mark anything made up as sample data, and keep it out of `final/`.

Later, once the GitHub Action exists: a problem becomes `problems/<id>/problem.chem.py` with its open
steps written as `sorry("what to show")`, and its pinned statement beside it. See
`projects/2026-12-11-day-one-prototype/notes.md`.
