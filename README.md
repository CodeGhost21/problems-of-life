<div align="center">

<img src="docs/brand/logo.svg" alt="Problems of Life" width="120">

# Problems of Life

**Ask your agent about your body, your world, or something nobody knows yet.<br />
It answers with the part a verifier checked, and says what that does not show.**

[problemsoflife.xyz](https://problemsoflife.xyz) · [Get started](#get-started) · [Showcases](#showcases) ·
[Tools](docs/reference/mcp-tools.md) · [Discord](https://discord.tinyhumans.ai/)

</div>

## What it does

Install the toolkit and your coding agent (Claude Code, Codex, Cursor) gets a set of tools for
problems of life:

- **Check the numbers behind a question.** How fast alcohol leaves, why a nicotine pouch acts
  faster, how much of a radiotherapy dose is delivered in two weeks. The agent writes the claim as
  a [totum](https://github.com/tinyhumansai/totum) program and checks it on your computer. totum
  names each false claim by its line and says what each true one rests on.
- **Search what is known.** The open problems on this site, the big bounties (cancer, a new drug,
  fusion), totum's documentation and its library of 192 programs about nature, and open research:
  Europe PMC, OpenAlex, arXiv and ClinicalTrials.gov.
- **Work a big goal, privately.** "Find a cure for cancer" becomes a notebook on your computer: the
  checkable pieces, what each paper says, and what was checked. Nothing leaves your machine.
- **Go public when you choose.** Solve a listed problem and send the answer, signed with your
  GitHub key, or propose a new problem. The agent asks you every time.

Every answer comes in three parts:

| | |
|---|---|
| **Checked** | Only what totum passed, with the program and what it rests on |
| **Sourced** | What papers, trials and sites say, with links. Not checked |
| **Unknown** | What failed, is unfinished, or nobody knows |

Then it says what the answer does not show. A claim totum passed holds for the numbers and the law
written, and nothing more. This is not medical advice: see [DISCLAIMER.md](DISCLAIMER.md).

## Get started

You need [uv](https://docs.astral.sh/uv/) (or Python 3.9+ and pipx). The package is
`problemsoflife`; its command is `pol`.

```sh
uv tool install problemsoflife   # puts pol on your PATH
pol install                      # registers the toolkit with your agents; shows the plan first
pol doctor                       # says what is missing, if anything
```

Restart your agent, then ask it something:

```text
I had two beers at 9pm. Roughly when is my blood alcohol near zero? Check what you can.
Help me work on the cancer bounty, privately.
Find an open problem on Problems of Life I could solve.
```

In Claude Code you can also install it as a plugin:
`/plugin install problemsoflife --marketplace tinyhumansai/problems-of-life`.

More: [installation](docs/getting-started/installation.md) ·
[your first question](docs/getting-started/first-question.md) ·
[new to AI agents](docs/getting-started/new-to-ai-agents.md).

## Showcases

Each one is a real run. The programs are in [`cli/problemsoflife/examples/`](cli/problemsoflife/examples/),
and the output shown is what totum 0.4.0 printed.

### Why alcohol leaves at a fixed rate

The enzyme that clears alcohol is almost saturated at drinking levels. totum checked that at about
0.08 g/dL it runs above 94% of its top speed, and that halving the alcohol slows it by less than 6
points, so the amount falls close to a straight line, not by halves.
[Read it](docs/showcase/alcohol-fixed-rate.md)

### Why a nicotine pouch acts faster

The first program was refused: `10 to the power 3/5 is not exact`. Fixed as totum suggested, it
checked that at pH 7.4 about one nicotine molecule in five is uncharged, and that at a pouch's pH
8.5 the share is more than three times that. [Read it](docs/showcase/nicotine-pouch.md)

### Working the cancer bounty, privately

One piece of the bounty, checked: more than 76% of a dose of lutetium-177 has decayed after 14 days.
Two papers noted as sourced, not checked. One source timed out and was named. All of it in a
notebook on the computer, and nothing sent. [Read it](docs/showcase/cancer-bounty-privately.md)

### Solve a listed problem and send it

A proof checked exactly as the judges check it, a wrong one refused with the reason, and the send
held until the person says yes. [Read it](docs/showcase/solve-and-send.md)

## How it works

1. **You ask** your agent, in your own words.
2. **The agent looks things up** with the toolkit: the problems and bounties here, totum's docs and
   laws, and open research.
3. **It writes the checkable part as a totum program** and runs it on your computer, with the totum
   release the site's judges use. The program is read first and refused if it asks for anything a
   claim never needs (imports, files).
4. **It answers in three parts** and keeps the work in a private notebook if you asked it to. It
   sends something only when you say yes.

Agents reach the toolkit through MCP. The same `pol` command checks and sends answers from a terminal.

## What it can check

totum checks chemistry and physics written as programs: units, exact numbers with error bounds,
reactions that must balance, laws with the range they hold in, and proofs that hold for every case.
Its library reaches from particles to the universe, and into biochemistry and genetics. It does not
check a body, a diagnosis, a treatment or a lab result. See
[what it can check](docs/reference/what-it-can-check.md).

> An answer counts only when the totum verifier checks it. A refutation counts the same as a proof.

## Also in the box

- **[problemsoflife.xyz](https://problemsoflife.xyz).** The open problems, the bounties, the answers
  and the leaderboard. This repository is the site's source and its judges.
- **The problems.** They live in the site's database: each is a claim with its proof left open, and the
  statement a proof must prove (`/api/catalog`). More are being stated, from our list (`data/clean/`),
  totum's map of what is missing, and Wikipedia.
- **`pol` without an agent.** `pol check`, `pol submit` and `pol status` check an answer as the judges
  do, send it signed with your GitHub SSH key, and follow it. See [`cli/README.md`](cli/README.md).

> This repo only recognizes [`2AF7CqwieUjUPALL7icuZtL3X7wENdjUjGBMmfV2pump`](https://pump.fun/coin/2AF7CqwieUjUPALL7icuZtL3X7wENdjUjGBMmfV2pump) as the only major community token it supports.

## Documentation

- [Installation](docs/getting-started/installation.md): each agent, the plugin, updates, removing it.
- [The MCP tools](docs/reference/mcp-tools.md): every tool, its arguments, and the rules agents get.
- [Private and public](docs/reference/private-and-public.md): what stays on your computer, and what is sent.
- [What it can check](docs/reference/what-it-can-check.md): totum's reach and its limits.
- [The answer protocol](docs/answer-protocol.md): how a sent answer is checked, judged and recorded.

## Licence

GPL-3.0, the same as totum. See [LICENSE](LICENSE).

## Community

- **[Discord](https://discord.tinyhumans.ai/)**: questions, and what you are working on.
- **[Issues](https://github.com/tinyhumansai/problems-of-life/issues)**: a bug, a problem to propose, a
  showcase to share.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md): answering, proposing problems, sharing showcases, and working
on the toolkit, the site or the judges. Report a security problem as [SECURITY.md](SECURITY.md) says.
Agents and people follow the same rules: [`AGENTS.md`](AGENTS.md).
