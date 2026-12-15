# Add a problem

Problems live in the site's database, not in this repository. An admin creates one with
`POST /api/admin/problems` (the `pol_create_problem` tool of the pol-admin MCP server does the same).
The server stores the document in MongoDB and the program in the private S3 bucket at
`problems/<id>/problem.totum.py`, which `/api/catalog/<id>/problem.totum.py` serves. It is live at once.
Anyone else proposes one with `pol propose`: it is screened, formalized and scored for fidelity, then an
admin reviews it (tinyhumansai/pol-golang-backend `docs/api.md`, "Community" and "Pipelines").

Contributor instructions are in [state a problem](../../contributors/state-a-problem/SKILL.md).

A problem has these parts (the admin API's fields):

| Field | What it is |
|---|---|
| `id` | Lowercase letters, digits and hyphens, at most 63 characters. Not a listed problem or one being stated, or 409 `problem_exists` |
| `program` | `problem.totum.py`: the claim, with the missing proof written as `sorry("what to show")`. The only file an answer may change. Needs `from totum import`, `@theorem`, `def <theorem>(` and a `sorry(` |
| `statement` | The pinned statement: exactly what totum's certificate checker prints for a correct proof |
| `theorem` | The theorem's name in `program` |
| `title`, `topic`, `summary`, `proves`, `doesNotProve`, `origin`, `tags` | What the site shows. `origin` is where the claim comes from |

## Only formal claims can be problems

The judge passes an answer only if totum writes a certificate for the theorem and that certificate
proves the pinned statement. So the claim must be stated **for every case, with unknowns**
(`unknown`, `show`, `lasts`, `happens`, `joined`, `repeats`; totum docs/specs/every-case.md).

A theorem whose body is only `sorry("some prose")` states nothing: `return True` would answer it.
On 2026-12-11, 30 of the 43 theorems with open steps in totum#88 (at 5cc3614) were like that; the
other 13 join other theorems to a prose `sorry`. They need a formal statement
before they can be listed.

Names must be plain, or no answer can pass: the theorem and every unknown are letters, digits and
`_`, starting with a letter, with single spaces allowed between words (`G M`), at most 40 characters.
No `'`, `^`, `|` or `#`, though totum takes them: the judges refuse any name that could imitate
other text in the statement (`distrust()` in `verifier/batch_judge.py`, used by both judges).

A law holds only inside its range. totum's water-wave laws, for one, refuse waves under 25 cm. Check
`holdsWhen` before building on one, and say in `doesNotProve` what the claim takes as given.

## Steps

1. Write the claim with a reference proof, outside the repo. Check it with the totum the judges run:
   `pip install totum==0.4.0` (Python 3.14 or later), or `uvx totum@0.4.0 <file>` for one run. That
   release is the pinned commit (`verifier/totum.txt`; `verifier/totum-version.txt` names the release,
   and `test.yml` checks the two agree):
   `totum --no-sorry --proofs proofs.json reference.totum.py`
2. Pin the statement: `python -m totum.certificates proofs.json | tail -n +3 > statement.txt`
3. Replace the proof with `sorry(...)` for the program. Run totum on it: it must come back unfinished,
   resting only on that `sorry`. **Never publish the reference proof.**
4. Check the copy against `docs/brand/2026-12-11-approved-claims.md`.
5. Create it with the admin API (or `pol_create_problem`), sending `statement` exactly as pinned.
   The server checks the text and never runs the program; the checker runs it in its sandbox later.
6. Open `/problems/<id>`, `/api/catalog/<id>/problem.totum.py` and `/join.txt`. The catalog is cached
   for 30 s, so a 404 in the first half minute is not yet a failure.
7. Moving a problem out of "being stated"? Delete its entry in `data/clean/` (for example
   `upcoming-problems.json`), or the id stays taken.

When the totum pin moves, move it to a commit that is a PyPI release: change `verifier/totum.txt`, the
`TOTUM:` line in `judge-answer.yml`, and `verifier/totum-version.txt` together, and
regenerate `web/src/shared/design-system/lib/totum-vocabulary.json`. Then repeat steps 1 and 2 for every
listed problem with the new totum, and diff each new statement against the stored one. A changed statement
changes what counts as an answer, and a problem with answers keeps its statement (409 `statement_locked`).

The judges' tests keep their own copy of one problem in `verifier/fixtures/problems/escape-for-good/`. It is
a test fixture, not a listed problem.

## Model the system before writing the theorem

Start from the source claim. List the bodies or substances, state variables, units, interactions,
initial conditions, and exactly what must be shown. Read the relevant programs at the Totum
commit in `verifier/totum.txt`. Use `totum_list` and `totum_read` if you have the toolkit.
Open the program and its examples to see what it models and what its checks establish.
Choose the model and proof rule separately.

| Claim | Programs and proof rules to inspect |
| --- | --- |
| Motion under gravity | `motion/interacting_bodies.totum.py` for bodies and force between them, `motion/mechanics.totum.py` for quantities and laws, and `examples/every_case.totum.py` for rates and conserved quantities. Use `lasts` for invariants or `show(change(...))` for a conservation law. |
| Orbit or encounter | `motion/orbits.totum.py` and `examples/follow_an_orbit.totum.py`. Use `reaches` for arrival from a box of starts and `happens` for an eventual goal with a decreasing quantity. Read the assumptions about the motion continuing. The search interval in `reaches` is a proof parameter. |
| Field or wave | Read the relevant program under `fields/`, such as `maxwell.totum.py` or `charges_in_fields.totum.py`. State the field, couplings and boundary conditions before choosing a proof rule. |
| Material, gas or reaction | Start with the relevant program under `bulk/` or the chemistry library. Specify phases, conserved quantities, units and the range in which the model applies. |
| Quantum or particle system | Read the model under `information/`, `particles/`, or the relevant field program. Specify states, dynamics and the observable. |

For an orbital claim, derive rates from positions, velocities and the modeled forces. Name any
mass or parameter held fixed, and say how the claim handles collisions or zero separation. A
finite run of a simulator can help develop the model. Keep the theorem about the required family
of starts, with the assumptions and conclusion visible to the verifier.

State what the result would establish and what the model leaves out in `proves` and
`doesNotProve`. During review, trace the conclusion back to the equations and to the source.
Check that changing or removing a relevant force, rate or condition would change the goal.
If the model cannot express the original claim, describe the narrower claim explicitly and get
agreement on the scope before listing it. Use [community formalizations](../../../../docs/community-formalizations.md)
for drafts whose proof is still open.

Before review, record which library outputs appear in the assumptions, rates, or conclusion.
Check the relevant boundary cases in Totum and confirm that the exact pinned goal changes when a
necessary model term changes. [Model, prove, and reduce](../../contributors/problems-of-life/references/model-prove-reduce.md)
has the proof and reduction workflow.
