# How Problems of Life points work

Points recognize verified proofs, approved reductions, and community problem contributions. A reduction breaks a problem into
smaller claims that can be proved separately. All pieces of a problem share one budget.

## How we set a problem's budget

For claims with a documented human impact, the starting budget is
`10,000 × √(people affected ÷ 10,000)`. We use a conservative estimate of the population
affected by the specific claim.

| People affected | Starting budget |
| ---: | ---: |
| 10,000 | 10,000 points |
| 1,000,000 | 100,000 points |
| 100,000,000 | 1,000,000 points |

Reviewers apply a severity multiplier of 0.5× for modest effects, 1× for substantial effects,
or 1.5× for lasting serious harm or mortality. Budgets round to whole points and stay between
1,000 and 5,000,000. For foundational work without a defensible population estimate, the
budget is 1,000 for a standalone result, 10,000 for a documented prerequisite, 50,000 for a
dependency shared by several results, or 100,000 for a dependency across fields.
Two independent reviewers approve the evidence and rationale. The problem page shows the
budget and its rationale. A problem without a reviewed estimate uses 1,000 points.

## How reducers share points

Your first eligible approved reduction in a problem tree puts you in that tree's reduction
pool immediately. Each distinct reducer adds up to 5 points. Further reductions by the same
person in the same tree do not increase their share. Subdividing a piece uses the same pool.

**Pool = the smallest of 5 × distinct reducers, 10,000 points, or 10% of the problem budget.**

Everyone in the pool shares it evenly. At 1,000 pooled points, 200 reducers each have 5.
With 300 reducers on a problem worth 1,000,000 points, the pool keeps growing to 1,500 and
each person still has 5. Once the pool reaches its cap, more people can still join, and
each person's share falls. The leaderboard displays the current share. If the pool cannot
be divided exactly into hundredths of a point, the leftover hundredths go to the lowest
GitHub account IDs in the pool.

| Problem budget | Distinct reducers | Shared pool | Points per reducer |
| ---: | ---: | ---: | ---: |
| 1,000,000 | 300 | 1,500 | 5 |
| 1,000,000 | 2,500 | 10,000 | 4 |
| 1,000 | 25 | 100 | 4 |

[Try the leaderboard calculator](/leaderboard#points-model).

## How proofs earn points

The first split funds its increase in the reduction pool from the root budget. Then it assigns
70% of its remaining budget to the reviewed gaps by weight and holds the rest for a direct proof.
Later splits fund any increase in the shared pool from the root's completion reserve.
Each later split gives 70% of its own allocation to its gaps and holds the rest for its proof. A first verified proof takes the budget still available in its branch and closes that
branch to further scoring. Later proofs and votes remain visible but add no points.
Points start fresh at launch, and previously solved claims stay closed.

## How the leaderboard ranks accounts

TINY holdings can multiply verified proof points by 1.5×, 3×, or 6× at 100,000, 1,000,000,
or 10,000,000 tokens. The ranking uses your lowest eligible tier across seven days of
scheduled balance checks. Starring Problems of Life with the same GitHub account adds a
separate 1.5× proof multiplier. Together the highest boosts reach 9×.
Reduction shares and contribution points have face value.

## How problem contributors earn points

A community statement earns its author 5 points once approved. Its quality score checks
clarity, scope, the success condition, evidence for premises, and how it differs from existing
problems. It says how well the problem is stated. Proofs follow the Totum verification process.

A published Totum formalization earns its author 10 points. One contributor can earn both awards
for the same problem. The Proposer badge counts approved statements. The Formalizer badge has
tiers at 1, 5, and 20 credited publications.

Confirmed abuse reverses affected awards. A deliberate or repeated violation can also
deduct 10% of legitimate base points at the time of the decision, up to 100,000 points.
Deductions apply to proof points first and then to reduction points, before boosts. You
can see and appeal a decision in your dashboard. Points and cash bounties are separate.
