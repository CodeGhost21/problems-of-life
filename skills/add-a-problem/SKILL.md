# Add a problem

A problem is a folder: `problems/<id>/` (lowercase letters, digits, hyphens).

| File | What it is |
|---|---|
| `problem.totum.py` | The claim, with the missing proof written as `sorry("what to show")`. The only file an answer may change. Since totum 3ae335d (and on PyPI since 0.4.0) programs must end in `.totum.py`; it refuses `.chem.py`. |
| `problem.json` | `title`, `topic`, `theorem` (its name), `proves`, `doesNotProve`, `source`. |
| `statement.txt` | The pinned statement: exactly what totum's certificate checker prints for a correct proof. |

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

## Steps

1. Write the claim with a reference proof, outside the repo. Check it with the totum the judges run:
   `pip install totum==0.4.0` (Python 3.14 or later), or `uvx totum@0.4.0 <file>` for one run. That
   release is the pinned commit (`verifier/totum.txt`; `verifier/totum-version.txt` names the release,
   and `test.yml` checks the two agree):
   `totum --no-sorry --proofs proofs.json reference.totum.py`
2. Pin the statement: `python -m totum.certificates proofs.json | tail -n +3 > problems/<id>/statement.txt`
3. Replace the proof with `sorry(...)` in `problem.totum.py`. **Never commit the reference proof.**
4. Write `problem.json`. Check the copy against `docs/brand/2026-12-11-approved-claims.md`.
5. Open `/en/problems/<id>` and `/join.txt`: the site and the agent guide read the folder directly.
6. Moving a problem out of "being stated"? Delete its entry in `data/clean/upcoming-problems.json`.
7. Run the judges' tests with totum installed from git at the pin (`pip install "$(cat verifier/totum.txt)"`;
   the batch judge refuses a totum with no commit, as a PyPI install is): `python verifier/test_judge.py`
   and `python verifier/test_batch_judge.py`.
8. Title the pull request `[infra] Add <id>`. Without that prefix, Check answer treats it as an answer
   and Judge answer marks it "not proved".

When the totum pin moves, move it to a commit that is a PyPI release: change `verifier/totum.txt`, the
`TOTUM:` line in `check-answer.yml` and `judge-answer.yml`, and `verifier/totum-version.txt` together, and
regenerate `web/src/shared/design-system/lib/totum-vocabulary.json`. Then repeat steps 1 and 2 for every
problem with the new totum, and diff each new `statement.txt` against the old. A changed statement changes what counts as an answer: explain it in the
pull request.
