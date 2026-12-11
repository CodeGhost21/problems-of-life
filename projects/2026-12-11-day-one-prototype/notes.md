# Day-one prototype: notes

Kept up to date by whoever works here, agent or person. Newest first.

## 2026-12-11, evening

- English only for now; Hindi, Spanish and Arabic removed. The i18n system stays (proxy, [lang],
  plurals, RTL, a switcher that hides itself with one locale).
- Each design now has its own fonts: Paper, Ink, High contrast (see brand/2026-12-11-colours.md).
- Landing page built in the Paper design: hero with the litmus rack, how an answer is checked,
  sample problems, "check a claim yourself" with litmas' own README example, what a pass means, credit.

## 2026-12-11

- Goal (team#77): list a problem → agent opens a PR → GitHub Action runs litmas → pass or fail shown.
- Owners: Elvin, Mithil (site); Steven, Sanil (verifier, litmas#88); Neil (gamification designs).
- Done: Next.js 16 foundation. 4 languages (en, hi, es, ar with RTL), 4 themes, design system,
  problems module reading sample data from `data/clean/problems.json`.
- Not done: the GitHub Action, real problems, problem pages, leaderboard.
- Decided: the Action runs in two jobs. Job one runs the PR's code with no secrets and writes
  `proofs.json` (`chemlean --no-sorry --proofs proofs.json`). Job two never checks out PR code; it
  runs litmas' standalone `certificates.py` on that file and compares each statement with the pinned one.
- Trap: `--proofs` skips theorems that showed nothing for every case. An empty file passes. Job two
  must require the pinned theorem name to be present.
- Open question for Steven and Sanil: which theorem from litmas#88 is the launch problem?
