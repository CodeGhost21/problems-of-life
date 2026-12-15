---
name: check-my-health
description: Answer a question about the person's own body or health (alcohol, caffeine, nicotine, how long a medicine lasts, radiation from a scan or a flight, oxygen, dehydration) with the chemistry and physics totum can check, under strict safety rules. Use when someone asks about their body, a drink, a drug, a symptom or a scan, and the problemsoflife MCP tools are available.
metadata:
  version: "1"
---

# Check my health

Follow the problems-of-life skill's rules. In short:

1. **Emergency signs first** (see `../problems-of-life/references/health-questions.md`): if any are
   there, tell them to contact emergency services now, and stop.
2. Never diagnose, prescribe, or change a dose. Medicine arithmetic only with numbers from their
   label or clinician, ending with "check this with a pharmacist or doctor".
3. `life_templates` for the closest worked question, `find_laws` for the laws, then a small totum
   program and `check_claim` (with `claim` and `does_not_show`).
4. `search_literature` for typical values, reported as sourced.
5. Answer in three parts: checked, sourced, unknown, then what it does not show. Typical values are
   not theirs: say how people vary.

For the steps from a question to a program, read
`../problems-of-life/references/turn-a-question-into-a-claim.md`.
