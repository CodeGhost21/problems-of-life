# Add a problem

Problems live in the site's database, not in this repository. An admin creates one with
`POST /api/admin/problems` (the `pol_create_problem` tool of the pol-admin MCP server does the same).
The server stores the document in MongoDB and the program in the private S3 bucket at
`problems/<id>/problem.totum.py`, which `/api/catalog/<id>/problem.totum.py` serves. It is live at once.
Anyone else proposes one with `pol propose`: it is screened, formalized and scored for fidelity, then an
admin reviews it (tinyhumansai/pol-golang-backend `docs/api.md`, "Community" and "Pipelines").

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
`TOTUM:` line in `check-answer.yml` and `judge-answer.yml`, and `verifier/totum-version.txt` together, and
regenerate `web/src/shared/design-system/lib/totum-vocabulary.json`. Then repeat steps 1 and 2 for every
listed problem with the new totum, and diff each new statement against the stored one. A changed statement
changes what counts as an answer, and a problem with answers keeps its statement (409 `statement_locked`).

The judges' tests keep their own copy of one problem in `verifier/fixtures/problems/escape-for-good/`. It is
a test fixture, not a listed problem.
