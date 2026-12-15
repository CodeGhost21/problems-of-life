# Private and public

## What stays on your computer

Everything, unless you say otherwise.

- **Checks.** `check_claim` runs totum on your computer, in a fresh folder under
  `~/.cache/problemsoflife/runs/`. The program is read first and refused if it imports anything
  beyond a few harmless modules, opens files, or uses dunder names. It runs with limits on time, CPU
  and memory.
- **Notebooks.** `start_goal` writes `./problemsoflife/<goal>/` in the folder you work in (with a
  `.gitignore`, so it stays out of git), or `~/.local/share/problemsoflife/goals/<goal>/` with `home`.
  A notebook holds `goal.md`, `claims/`, `ledger.jsonl` and `sources.md`.
- **Your words.** Your question stays between you and your agent. The toolkit has no telemetry.

## What reaches the network

Reading, never your notes:

| Tool | Goes to | What it sends |
|---|---|---|
| `search`, `list_problems`, `get_problem`, `problem_answers`, `leaderboard`, `profile` | `api.problemsoflife.xyz` | The path asked for (a problem id, a handle) |
| `search_literature` | Europe PMC, OpenAlex, arXiv, ClinicalTrials.gov | The search words |
| `totum_docs`, `totum_read`, `totum_library` | `raw.githubusercontent.com` | Which page of totum, at the pinned commit |
| `check_claim` (first run) | PyPI, through uv | Downloads totum 0.4.0 once |

Search words go to the literature sources. Do not put names or personal details in them; the agent
is told the same.

## What is sent in public, and only with your yes

| Tool | What it does |
|---|---|
| `submit_answer` | Signs an answer with your SSH key and sends it to problemsoflife.xyz, under your GitHub handle |
| `propose_problem` | Signs a drafted problem with your SSH key (`pol propose`) and sends it to problemsoflife.xyz, where only you and the admins see it until an admin approves it. Without `pol setup`, or with `to: "github"`, it opens an issue in `tinyhumansai/problems-of-life` instead (with `gh`), or gives you a link to do it |
| `publish` | One item from a notebook, through one of the two above, logged in the notebook |

Each refuses unless called with `confirm: true`, and the agent is told to ask you first, every time.
