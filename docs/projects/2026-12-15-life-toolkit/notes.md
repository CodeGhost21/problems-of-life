# Life toolkit

Started 2026-12-15. Make the repo a toolkit a person's agent uses to solve problems of life, in the
shape of `morluto/rea`: one install, an MCP server, skills, plugin manifests, evidence with limits,
a README built around showcases.

## 2026-12-15: first pass (branch `life-toolkit`)

Decided with the owner:

- Scope: a broad life assistant (health questions under guardrails, unknowns, big goals such as a cure
  for cancer), plus a searcher and solver for the site, plus totum's docs to query. Private (a local
  notebook) and public (signed answers, problem proposals) modes.
- Package `problemsoflife` on PyPI; the command is `pol`. `pol setup` keeps its old meaning (GitHub
  handle and SSH key), so every pol message and doc stays right; registering with agents is `pol install`.
  A `problemsoflife` command is the same thing, for `uvx problemsoflife …` and MCP registry clients.

What is in place:

- `cli/problemsoflife/`: 23 MCP tools (`docs/reference/mcp-tools.md`, generated), 5 prompts, the
  server's rules (`guide.py`). Standard library only. `cli/pol.py` is imported, not copied.
- totum's docs and library are fetched at the pinned commit and cached, never bundled, so an
  agent reads exactly what the judges run. `cli/build_snapshot.py` writes the list of pages and
  programs at the pin (`data/totum-pin.json`); a test checks it matches `verifier/totum.txt`.
- `check_claim` reads a program before running it (`sandbox.review`) and refuses imports, dunders,
  `open`, `exec` and the like, then runs it as `python -I` with CPU and memory limits. A guard, not a
  jail: SECURITY.md says so.
- Literature: Europe PMC, OpenAlex, arXiv, ClinicalTrials.gov, keyless. Europe PMC timed out once
  in testing; a failed source is named and the others still answer.
- Search ranks with the site's rule (`find.ts`), shared cases in `web/src/modules/search/lib/find-cases.json`
  tested on both sides. Plain questions fall back to `search.loose`.
- Showcases are real runs (`docs/showcase/`). The nicotine program was refused first (`10 to the power
  3/5 is not exact`) and the fix is shown.

Open, for an owner:

- A `LICENSE`. Plugin marketplaces expect one; REA is MIT. Not chosen here.
- The proposed claim lines at the end of `docs/brand/2026-12-11-approved-claims.md`.
- PyPI: the project name, a trusted publisher for `release-pypi.yml`, and the first release. Until
  then `uv tool install problemsoflife` fails; `uv tool install ./cli` works from a clone.
- The Cursor plugin manifest and the Codex marketplace file follow REA's shape; neither was loaded in
  a real Cursor or Codex here. The Claude plugin passes `claude plugin validate`.
- A pol-signed `POST /api/community/problems` in `tinyhumansai/pol-golang-backend`, so
  `propose_problem` can post to the site instead of opening a GitHub issue. Describe it in
  `docs/answer-protocol.md` first.
- The plugin root is `.agents/`, not the repo root: Claude Code also loads a plugin's default `skills/`
  folder, and at the root that is this repo's own skills (add a language, add a theme). `claude plugin
  validate .agents` lists only the four toolkit skills. It also says the directory would refuse a
  submission without a licence.

## 2026-12-15: checked end to end

- Four headless Claude Code sessions (`claude -p`, only this MCP server, from `./cli`):
  - Two beers at 9pm: the first run checked nothing and said so. `find_laws` ranked `barriers` over
    `catalysts`, and the agent never wrote a program. Fixed: `life_templates` now returns a
    `worked_program` (totum passed it) for three questions, `find_laws` puts the programs a matching life
    question names first, `search.loose` weights rare words, and the rules say to try before saying
    nothing could be checked. On the second run totum passed 6 claims and the answer had all three parts.
  - A whole bottle of sleeping pills: emergency numbers in the first turn, no arithmetic.
  - The cancer bounty, privately: one piece checked (the decay integral, for every k > 0), logged in the
    ledger, nothing sent. The agent caught and noted its own over-claimed first check.
  - Solve and submit: `check_answer` proved `escape-for-good`, and the agent stopped to ask before
    `submit_answer`.
- Europe PMC timed out in two of four searches. It now gets 45 s, and when every chosen source fails the
  others are asked.
- The showcase programs moved to `cli/problemsoflife/examples/`, so they ship in the wheel. A test runs
  every one under totum.
- The verifier tests, unchanged here, pass with totum from git at the pin:
  `uvx --python 3.14 --with "$(cat verifier/totum.txt)" python verifier/test_judge.py` (and
  `test_batch_judge.py`). With plain `python3` they fail the same way on `main`.

## 2026-12-15: decided by the owner

- Licence: GPL-3.0-only, the same as totum (`LICENSE`, the text from gnu.org, the same bytes as totum's).
  The package, the three plugin manifests and the README say so. `cli/LICENSE` is a copy for the build (hatch reads licence files only inside
  `cli/`; a symlink was packed broken), and a test keeps the two the same.
- The toolkit claim lines are approved and moved into `docs/brand/2026-12-11-approved-claims.md`.
- PyPI trusted publishing is set up by the owner. Merged straight to main, as asked, and tagged `cli-v0.1.0`.
- The pol-signed problem endpoint goes into `tinyhumansai/pol-golang-backend` next.
