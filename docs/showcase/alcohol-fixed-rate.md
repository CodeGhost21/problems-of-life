# Why alcohol leaves at a fixed rate

**The question:** "I had two beers at 9pm. Roughly when is my blood alcohol near zero?"

The toolkit's rules come first. No emergency signs, so it goes on. It will not say when this person is
safe to drive, and it says so.

## The steps, tool by tool

1. `life_templates` with "alcohol" found *Why alcohol leaves the body at a fixed rate, not a fixed
   fraction*: the claim, the programs it needs (`catalysts`, `kinetics`), and what a pass would not show.
2. `find_laws` listed `catalysts` among the programs, and `totum_library catalysts` gave Michaelis
   and Menten: `saturation(substrate, enzyme, turns_over, michaelis)`.
3. A program, [`alcohol-near-saturation.totum.py`](../../cli/problemsoflife/examples/alcohol-near-saturation.totum.py),
   went to `check_claim`.

## What totum said

```text
alcohol-near-saturation.totum.py: ok (3 theorems)
  theorem 'near_the_legal_limit_the_enzyme_is_nearly_flat_out': rests on nothing but its own numbers
  theorem 'at_half_that_it_is_still_close': rests on nothing but its own numbers
  theorem 'halving_the_alcohol_barely_slows_it': rests on nothing but its own numbers
```

## The answer, in three parts

**Checked** (totum 0.4.0 passed the program): with an enzyme half-saturated at 1 mM, at 17 mM of
alcohol (about 0.08 g/dL) it runs above 94% of its top speed, and at 9 mM (about 0.04 g/dL) above
89%. Halving the alcohol from 17 mM slows it by less than 6 points of its top speed. So the amount
falls close to a straight line, not by halves, which is why "about one drink an hour" is a rate
and not a fraction. Each claim rests on nothing but its own numbers.

**Sourced, not checked:** the half-saturation constant of about 1 mM and the hourly clearance rate
a person typically has come from the literature (`search_literature`), with links.

**Unknown:** this person's own rate. It varies with body size, liver, sex, food and genetics.

**Does not show:** when it is safe for this person to drive. The answer says not to drive after
drinking, whatever the arithmetic says.
