# Add a reduction

Maintainers use this skill to publish linked pieces. Contributors can use the
[reduction guide](../../.agents/skills/problems-of-life/references/model-prove-reduce.md) and send a plan for site review with pol.

Break a listed problem into pieces that others can answer separately. Read `docs/reductions.md` first.

**Listed problems now live in the site's database, not in `problems/`.** The admin API
(`POST /api/admin/problems`, or the pol-admin MCP's `pol_create_problem`) makes each piece, with `parent`
and `gap`. It has no field for the parent's plan (`reduction.totum.py`) yet, so a new plan cannot be
stored. Until the API takes one, write and check the plan as below, outside the repo, and ask a
maintainer. The steps that name `problems/` and `problem.json` describe the old file layout.

## Steps

1. Read the parent's pinned statement and Totum model. Write the implication from each proposed
   piece to the unchanged parent. Identify the assumptions shared across pieces and the inputs
   that pass from one piece to the next.
2. Write `problems/<parent>/reduction.totum.py` using the parent's theorem name. Give each missing
   step its own theorem and a distinct `sorry("what is still to be shown")`. Use the pinned library
   for laws, quantities and lemmas that are already available.
3. Run `totum --evidence --sorries problems/<parent>/reduction.totum.py` at the pin. Test the
   finished steps and check that the parent depends on every intended gap. Attach units and
   domain conditions. Keep a dependency list so readers can trace each use of a child.
4. Follow [add a problem](../add-a-problem/SKILL.md) to pin an independently checkable child
   statement for each gap. Set its `parent` and exact `gap` text in `problem.json`. Use the name
   `<parent>-<what it shows>`. Add the author, PR, and date to the parent's `reduction` metadata.
5. Run `npm run check` from `web/` and `python verifier/check_reduction.py <parent>` from the root
   with Totum at the pin. Submit the plan and all children together. Ask the reviewer to verify
   the implication from the child statements to the pinned parent, including cross-piece assumptions.
6. A completed parent needs its own certificate. Assemble the child proofs into the original
   theorem and run `check_answer` or the judge against the parent's pin.

Use the [model and proof guide](../../.agents/skills/problems-of-life/references/model-prove-reduce.md)
for finding lemmas and deciding what to check first.
