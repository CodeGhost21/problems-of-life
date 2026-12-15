# Why a nicotine pouch acts faster

**The question:** "Why does a nicotine pouch hit faster than gum?"

## The steps, tool by tool

1. `life_templates` with "nicotine" found *Why a nicotine pouch hits differently from a cigarette*:
   only the uncharged free base crosses a membrane quickly, and its share depends on pH.
2. A program with the Henderson and Hasselbalch share, `1 / (1 + 10 ** (pKa - pH))`, went to `check_claim`.

## The first try was refused

```text
nicotine-first-try.totum.py:8: error: 10 to the power 3/5 is not exact; use sqrt(x), or exp(y * log(x)) for x ** y
```

totum does not round. Ten to the power 0.6 is not a fraction, so it asks for `exp` and `log`, which
give a number with a proven error bound. The line became:

```python
return 1 / (1 + exp((pka - ph) * log(exact("10"))))
```

## What totum said

[`nicotine-free-base.totum.py`](../../cli/problemsoflife/examples/nicotine-free-base.totum.py):

```text
nicotine-free-base.totum.py: ok (3 theorems)
  theorem 'at_blood_ph_one_molecule_in_five_is_free_base': rests on nothing but its own numbers
  theorem 'a_pouch_at_ph_8_5_has_more_than_three_times_as_much': rests on nothing but its own numbers
  theorem 'at_the_pka_it_is_exactly_half': rests on nothing but its own numbers
```

## The answer, in three parts

**Checked:** with a pKa of 8.0, between 19% and 21% of nicotine is free base at pH 7.4. At pH 8.5
the share is more than three times that. At pH 8.0 it is exactly half.

**Sourced, not checked:** the pKa near 8.0, and the pH a given pouch is buffered to. Products
differ; the label or the maker's data says which.

**Unknown:** how much nicotine any particular product delivers to a person.

**Does not show:** anything about craving, dependence, or whether a product helps someone stop
smoking. The share is chemistry; what a person feels is not.
