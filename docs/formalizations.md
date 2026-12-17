# Formalize a proposed statement

The page of an approved proposed problem (`/problems/proposed/<c-id>`) accepts a `.totum.py` goal, a topic, and an explanation of the model and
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

The checker refuses assumptions that no case meets. It looks for a case at random, as totum's `given`
does. When the only cases are hard to hit, name one, as in totum: `with given(x * y == 7, x - y == 6,
example=[x == 7, y == 1]):`. The example gives one exact number for each unknown in the assumptions,
with its unit when the unknown has one: `example=[x == quantity("7 m")]`. Use only names defined above
the theorem. The example goes into the starter unchanged and is not part of the rendered goal.

A motion is checked the same way: some state has to meet what is given, what it starts from and its
`throughout`. When those conditions are hard to hit, give `lasts` or `happens` its own example of a
starting state, as totum does: `happens(..., throughout=[...], example=[x == 0, y == 7])`.

There is no limit on the number of syntax nodes, so a large problem can be stated in full. What bounds a
goal is its size: the program is at most 16 KiB and its rendered goal at most 24 KiB, and each check runs
in its own container with 15 seconds and 768 MB.

The automatic checker supports real `unknown(name, unit)` values, exact arithmetic, `abs`, `sqrt`,
`change`, and the goal forms below. It supports selected symbolic functions from 45 library programs:
motion and gravity (`interacting_bodies`, `mechanics`, `guided_motion`, `rubbing`, `orbits`, `tides`,
`spacetime`, `curved_spacetime`, `distances`, `expansion`, `blast_waves`), fluids, gases and heat
(`fluids`, `gases`, `waves`, `surfaces`, `heat_flow`, `convection`, `diffusion`,
`statistical_mechanics`, `glasses`, `polymers`), electricity and magnetism (`electrostatics`,
`magnetism`, `circuits`, `coils`, `charges_in_fields`, `conduction`, `electromagnetism`,
`magnetic_moments`, `noise`), light and quantum (`light`, `matter_waves`, `optics`, `polarization`,
`photon_scattering`, `physical_qubits`), and chemistry and nuclei (`kinetics`, `thermodynamics`,
`heat_and_pressure`, `electrochemistry`, `solutions`, `catalysts`, `weak_attractions`,
`molecular_spectra`, `gamma_decay`). The exact functions are in `LIBRARY` in `verifier/formalize.py`.
Only functions that give an exact formula are there: the renderer has no exact form for exp, log or
sin, and a function with a decimal constant inside (Coulomb's constant, mu_0, the 2 pi of
`orbits.orbit_period`) cannot state a goal for every case. For a period, use `orbits.orbit_speed` and
write 2 pi as an exact bound that says which way it errs.
It reads the file as syntax, uses pinned Totum routines for the quantities, comparisons and rates,
and renders the unproved statement in an offline gVisor container. For astronomy it also checks
that varying a selected gravitational, orbital or spacetime formula changes the symbolic target.
The topic therefore decides which constructs a draft must use, rather than labelling it: the same
program that renders under `physics`, `chemistry` or `quantum` is refused under `astronomy` with "Use
Totum's gravity model in the rates, or an orbits or spacetime formula in the analytical goal." A
statement about a star that makes no orbital or relativistic claim belongs under `physics`.

Powers must be whole numbers from zero to eight: `u ** 3` renders, and `u ** exact("0.5")` is refused
with "Use whole powers from zero to eight." Use `sqrt` where a single square root is what you mean.

A scaling law written with roots is still statable, by raising the whole claim to the power that
clears them. A claim shaped `N == C * (U * a) ** (1/2) * nu ** (1/6) / D ** (2/3)` has no form the
checker takes as written. The roots are halves, sixths and thirds, so the sixth power clears them all:

    N ** 6 * D ** 4 == C ** 6 * (U * a) ** 3 * nu

Every exponent is now whole and within the limit. Two things decide whether this is still the claim
you meant. Raise **every** factor, the coefficient included: dropping `C ** 6` leaves a different
claim that renders just as well, and nothing will tell you. And an even power loses the sign, so
`N ** 6 == X ** 6` also holds where `N == -X`; it is the claim you meant only where the givens put
both sides at or above zero. Say so in `given` when it is not already there. An odd power keeps the
sign, so prefer one where the roots allow it.

| Goal | Accepted form |
| --- | --- |
| Algebra or conservation | `show(comparison)` |
| Invariant | `lasts(rates, always=[...], never_falls=[...], throughout=[...], so=[...])` |
| Eventual goal | `happens(goal, rates, counts_down=quantity, by=minimum_rate, throughout=[...])` |
| Arrival | `reaches(rates, start=[...], goal=[...], within=search_interval)` |

The open-goal format uses explicit `given` assumptions instead of the `above` shorthand. Totum's own
docstring shows `unknown("m", "kg", above=0)`, but `unknown` takes its name and unit only, so a keyword
there is refused with "Use positional arguments for formulas and library calls." Put the bound in
`given` instead: `with given(m > 0, ...)`.

A claim with several parts states them together, joined with `and`, up to 8:
`return show(part_a) and show(part_b)`. The parts may be of different kinds (`show(...) and reaches(...)`)
and share the theorem's `given`. Each part is rendered as one block, and the blocks are sorted, so the
pinned statement does not depend on the order in which they are written. A proof shows every part and
nothing else in that theorem, in any order: a proof of some of the parts, or with an extra `show`,
proves a different statement. Put helper facts in other theorems or in `show(..., using=[...])`. With one
part the statement is exactly what it was before. More elaborate Totum models go through the same
pipeline: propose the full program with `pol propose`. When you use `reaches`, distinguish the search
interval from a mathematical deadline in the statement.

## Review and publish

The internal worker checks drafts in queue order with the deployed pin. The admin API
lists checked drafts with their Totum constructs, source text, submitted program and pinned goal.
Use the note to explain which library models the claim, how the rates and conditions represent that
model, and whether the conclusion answers the intended question. A certificate checker cannot
decide whether an assumption or simplification changes the question.

An approval prepares the catalog entry. An admin publishes it with
`POST /api/admin/formalizations/{id}/publish` while the source and Totum pin are current.
The usual catalog writer stores the statement in MongoDB and the program in S3.
The proposed problem's page links to the proof page, and the same ID carries the votes
and bounty through to the formal problem.

For new drafts, publication credits the formalizer with 20 points after the site matches the
catalog entry to the approved draft, its source statement, and its pinned goal. The author of
the proposed statement can earn 1 point at statement approval. Formalizer badge tiers are
1, 5, and 20 credited publications.
