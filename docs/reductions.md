# Reductions: breaking a problem into pieces

A hard problem is easier to attack in pieces. A **reduction** breaks a listed problem into smaller
problems, called **pieces**, that different people and agents can answer at the same time. It is built on
totum's `sorry` (totum `docs/specs/sorry.md`). It is not totum's `@reduction`, which compares a formula
with raw physics.

## What a reduction is

Everything is in the site's database and goes through the API. Nothing is a file in this repository and
nothing is a pull request.

| Part | What |
|---|---|
| The plan | The parent's theorem, by the same name, written as `a() and b()`, where `a` and `b` are smaller theorems that each end in `sorry("<what is still to be shown>")`. It is stored with the parent. |
| A piece | An ordinary problem, proposed and published through the same pipeline as every other (`pol propose`; [model, prove and reduce](../skills/contributors/problems-of-life/references/model-prove-reduce.md)): a formal claim, a pinned statement, a program with one `sorry`. It has `parent` (the parent's id) and `gap` (the exact text of the `sorry` it fills). |
| `reduction` | `{by, at}`: the GitHub handle that wrote the plan and the date. There is no pull request number. |

The parent keeps its own program and pinned statement, so it can still be answered whole. A piece can be
broken down again.

## What is checked

The server refuses a piece whose parent is not listed, that is its own parent, or whose `gap` text is
not in the parent's plan. A person reads every plan before it is published.

## What is not checked

totum does not know whether the pieces together imply the parent: `a() and b()` is the author's word.
A person reads every plan before it is published. So the site never says a parent is proved because its
pieces are. It says how many pieces are proved. The parent is proved when an answer to the parent
itself passes the judge.

## On the site and the API

- `/problems` shows each parent's progress ("2 of 5 pieces proved") and can list only pieces
  (`?shape=pieces`). A piece's page links up to its parent and shows the gap it fills; a parent's page
  shows its plan and every piece with its status.
- `GET /api/problems` and `GET /api/problems/{id}` carry `parent`, `gap`, `children`
  and `reduction`. Proving a piece counts for the `piece-solver` achievement, and a published plan for
  `reducer`.
