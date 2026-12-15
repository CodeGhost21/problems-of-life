# Formalize a community statement

Approved community pages accept a `.totum.py` goal, a topic, and an explanation of the model and
scope. The page shows each contributor the status of their own drafts.

Use the library and proof rule that describe the original claim. The
[add a problem skill](../skills/maintainers/add-a-problem/SKILL.md) lists the starting points by domain.
For example, a gravitational motion draft can load the pinned `interacting_bodies` program,
build bodies with their masses and spatial coordinates, and use its gravity function to derive
the acceleration in the rates passed to `lasts`, `happens`, or `reaches`. For a conserved
quantity, use `show(change(quantity, rates) == 0)`.

## Goal file

Begin with `from totum import *`. Use named assignments and one `@theorem` with no arguments.
Supply assumptions explicitly with `with given(...)`. Within the theorem you can name formulas
and rates before returning the goal directly.

The automatic checker supports real `unknown(name, unit)` values, exact arithmetic, `abs`, `sqrt`,
`change`, and the goal forms below. It supports selected symbolic functions from
`interacting_bodies`, `mechanics`, `orbits`, `spacetime`, `electrostatics`, `magnetism`,
`fluids`, `gases`, and `physical_qubits`. The exact list is in `verifier/formalize.py`.
It reads the file as syntax, uses pinned Totum routines for the quantities, comparisons and rates,
and renders the unproved statement in an offline gVisor container. For astronomy it also checks
that varying a selected gravitational, orbital or spacetime formula changes the symbolic target.

| Goal | Accepted form |
| --- | --- |
| Algebra or conservation | `show(comparison)` |
| Invariant | `lasts(rates, always=[...], never_falls=[...], throughout=[...], so=[...])` |
| Eventual goal | `happens(goal, rates, counts_down=quantity, by=minimum_rate, throughout=[...])` |
| Arrival | `reaches(rates, start=[...], goal=[...], within=search_interval)` |

The open-goal format uses explicit `given` assumptions instead of the `above` shorthand, and
the approval route currently accepts one goal. More elaborate Totum models can still go through
the existing maintainer-led problem process. When you use `reaches`, distinguish the search
interval from a mathematical deadline in the statement.

## Review and publish

The `formalize.yml` workflow checks drafts in queue order with the deployed pin. The admin API
lists checked drafts with their Totum constructs, source text, submitted program and pinned goal.
Use the note to explain which library models the claim, how the rates and conditions represent that
model, and whether the conclusion answers the intended question. A certificate checker cannot
decide whether an assumption or simplification changes the question.

An approval prepares the catalog entry. An admin publishes it with
`POST /api/admin/community/formalizations/{id}/publish` while the source and Totum pin are current.
The usual catalog writer stores the statement in MongoDB and the program in S3.
The original community page links to the proof page, and the same ID carries the votes
and bounty through to the formal problem.

For new drafts, publication credits the formalizer with 10 points after the site matches the
catalog entry to the approved draft, its source statement, and its pinned goal. The author of
the community statement can earn 5 points at statement approval. Formalizer badge tiers are
1, 5, and 20 credited publications.
