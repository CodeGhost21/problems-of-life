# Working the cancer bounty, privately

**The question:** "Help me work on a cure for cancer. Keep it private."

The goal is allowed to be that big. The rule is that it is never called reached: what is reported
is the exact claim totum checked, and what it does not show.

## The steps, tool by tool

1. `get_bounty cancer` gave the bounty's checkable pieces: choosing an isotope for targeted
   radiotherapy, why a heavy hydrogen makes a drug last longer, and why dopamine cannot be taken as
   a pill but L-DOPA can. Each came with its status (worth solving) and what a pass would not show:
   "That a treatment works in a patient. The verifier checks the physics and the chemistry, not a body."
2. `start_goal` opened a notebook in `./problemsoflife/find-a-cure-for-cancer/`, private, with a
   `.gitignore` so it stays out of git.
3. `search_literature` for "lutetium-177 PSMA radioligand therapy dosimetry". On the first run Europe
   PMC timed out; the result named it (`"sources_failed": {"europepmc": "The read operation timed
   out"}`) and OpenAlex and ClinicalTrials.gov still answered. The second run got Europe PMC too.
   Two papers went into the notebook with `note`. They are kept as sourced, not checked.
4. A program, [`lutetium-177-dose-over-two-weeks.totum.py`](../../cli/problemsoflife/examples/lutetium-177-dose-over-two-weeks.totum.py),
   using `chance_to_survive` from totum's `decay` program, went to `check_claim` with the goal.

## What totum said

```text
lutetium-177-dose-over-two-weeks.totum.py: ok (3 theorems)
  theorem 'most_of_the_dose_is_given_in_the_first_two_weeks': rests on nothing but its own numbers
  theorem 'the_first_week_gives_more_than_half': rests on nothing but its own numbers
  theorem 'a_tenth_is_still_waiting_after_three_weeks': rests on nothing but its own numbers
```

## The notebook

`goal_status` reports it in three parts:

```json
{
 "checked": ["Over 76% of a Lu-177 dose has decayed after 14 days, given its 6.647-day half-life."],
 "not_checked": [{"text": "Two lutetium-177 dosimetry papers to read.",
                  "sources": [{"title": "PSMA-directed radioligand therapy and radium-223 in prostate cancer bone metastases.", "year": "2026", "url": "https://europepmc.org/article/MED/42951717"},
                              {"title": "Phase 1 Dose-Escalation Study of the Rapid-Clearance Radioligand [177Lu]Lu-P17-087 in Metastatic Castration-Resistant Prostate Cancer: Dosimetry, Safety, and Preliminary Efficacy.", "year": "2026", "url": "https://europepmc.org/article/MED/42785946"}]}],
 "unknown": []
}
```

Each check is a line in `ledger.jsonl`, with the program's sha256, the totum version, the verdict,
what it rests on, and what it does not show:

```json
{"event": "check", "claim": "Over 76% of a Lu-177 dose has decayed after 14 days, given its 6.647-day half-life.", "verdict": "passed", "program": "claims/ac643400995c.totum.py", "totum": "0.4.0", "does_not_show": "How much of that dose reaches a tumour, or whether the therapy helps anyone."}
```

Nothing was sent. To make a piece public, an agent drafts it (`draft_problem`) and asks before
`publish`.

## What this is, and is not

One fact a treatment stands on holds: the decay arithmetic for this isotope. That is not a cure, and
not evidence that any therapy works. It is one piece, checked, that anyone building on it can trust
for exactly what it says.
