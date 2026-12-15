# Add a reduction

Break a listed problem into pieces that others can answer separately. Read `docs/reductions.md` first.

**Listed problems now live in the site's database, not in `problems/`.** The admin API
(`POST /api/admin/problems`, or the pol-admin MCP's `pol_create_problem`) makes each piece, with `parent`
and `gap`. It has no field for the parent's plan (`reduction.totum.py`) yet, so a new plan cannot be
stored. Until the API takes one, write and check the plan as below, outside the repo, and ask a
maintainer. The steps that name `problems/` and `problem.json` describe the old file layout.

## Steps

1. Pick a listed problem `<parent>`. Write `problems/<parent>/reduction.totum.py`: its theorem, under the
   same name as `theorem` in its `problem.json`, as a plan that uses smaller theorems. End each smaller
   theorem in `sorry("<what is still to be shown>")`. Give each gap its own wording.
2. Try the plan on cases, as totum's `docs/specs/sorry.md` says: the steps beside a gap are checked, so a
   wrong plan fails before anyone works on it.
3. Check it with the totum the judges run (`pip install totum==0.4.0`, Python 3.14 or later): `totum --sorries problems/<parent>/reduction.totum.py` lists each gap.
4. For each gap, add a piece with `skills/add-a-problem/`: a formal claim with unknowns, a reference proof
   checked outside the repo, a pinned `statement.txt`, and in `problem.json`
   `"parent": "<parent>"` and `"gap": "<the sorry text, exactly>"`. Name it `<parent>-<what it shows>`.
5. In the parent's `problem.json` add `"reduction": {"by": "<your github handle>", "pr": <number>, "at": "<date>"}`.
6. Run, from `web/`: `npm run check`; and from the repo root, with the pinned totum installed:
   `python verifier/check_reduction.py <parent>`.
7. Open one pull request with the plan and all its pieces. A person reviews the plan: totum does not
   check that the pieces imply the parent.
