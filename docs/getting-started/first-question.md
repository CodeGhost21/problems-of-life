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

Ask your agent to use [`state-a-problem`](../../skills/contributors/state-a-problem/SKILL.md)
with your open question. MCP clients with a prompt picker can select `state-a-problem` and enter
the question there. The skill is included in `problemsoflife` 0.3.1. Run `pol update` if you installed
an earlier release.

The agent checks representative cases with Totum and prepares a local draft. Once you approve
the preview, it sends the proposal through the signed Problems of Life API. After the site
approves the statement, ask the agent to prepare its declarative goal with
`draft_formalization` and review it from the problem's signed-in page (`/problems/proposed/<c-id>`).
