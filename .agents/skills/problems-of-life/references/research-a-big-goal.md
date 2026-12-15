# Research a big goal

A goal like "find a cure for cancer" is worked one checkable piece at a time.

1. `get_bounty` (no id lists them). A bounty names its pieces: claims that are listed, worth
   solving, or still being stated, each with what a pass would not show.
2. `start_goal` with the goal in the person's words, `bounty` set, and `mode` private unless they
   ask for public. Tell them where the notebook is and that nothing leaves the computer.
3. For each piece, or a new one you and the person choose:
   - `search_literature` for what is known. `note` the useful results with their sources. They stay
     marked as not checked.
   - `find_laws`, `totum_library`, `totum_docs` to state the piece as a program.
   - `check_claim` with `goal`, `claim` and `does_not_show`. The ledger keeps the program, the
     verdict and what it rests on.
4. `goal_status` shows the three parts: checked, sourced, unknown. Use it to pick up next time.
5. Going public is one item at a time, and only with the person's yes:
   - a proof of a listed problem: `check_answer`, then `publish` with kind `answer`;
   - a new claim worth listing: `draft_problem`, then `publish` with kind `problem`.

Say plainly what a checked piece means: one fact the goal stands on holds. It is not the goal.
