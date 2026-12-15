# Your first question

After `pol install` and a restart, ask your agent in your own words. Three to try:

```text
I had two beers at 9pm. Roughly when is my blood alcohol near zero? Check what you can.
```

It looks for a worked question (`life_templates`), the laws it needs (`find_laws`), writes a small
totum program and checks it (`check_claim`). You get three parts: what totum checked, what is sourced
from papers, and what is unknown, then what the answer does not show. It will not tell you when you
are safe to drive.

```text
Help me work on the cancer bounty, privately.
```

It opens the bounty (`get_bounty`), starts a notebook in `./problemsoflife/` (`start_goal`), reads the
literature (`search_literature`) and checks one piece at a time. Nothing is sent.

```text
Find an open problem on Problems of Life I could solve.
```

It lists the problems (`list_problems`), reads one (`get_problem`), writes a proof and checks it as the
judges will (`check_answer`). It asks you before sending anything.

## Reading an answer

- **Checked** means totum ran the program and every claim in it held. Ask to see the program: it is
  short, and it is the whole claim.
- **Rests on** says what a check depended on: its own numbers, a law of the library (with its range),
  assumptions, or a step left open.
- **Sourced** means someone wrote it down. Follow the link.
- **Does not show** is the part to read twice.

If the agent calls something checked without a program and a `passed` from totum, ask it for both.

## State a new problem

Use the [state a problem skill](../../.agents/skills/state-a-problem/SKILL.md) to model the goal in
Totum, prepare it with `draft_problem`, and send the proposal through the signed Problems of Life
API with `propose_problem`. Once the site approves a community statement, use
`draft_formalization` to render the open goal and review it locally. Submit it from the signed-in
community page.
