# Turn a question into a claim

1. **Find the part that is chemistry or physics.** "When can I drive after two beers?" holds a
   claim about how fast an enzyme clears alcohol. "Is this pouch worse than a cigarette?" holds a
   claim about how much nicotine is uncharged at a given pH. Name it in one sentence.
2. **Find the laws.** `find_laws` with the sentence. Read the program's map line: `things`, `laws`,
   `holdsWhen`. A law holds only inside its range; outside it totum refuses rather than guess.
   `totum_library` shows the source and the functions it offers.
3. **Look at a worked start.** `life_templates` has ten questions from life with their claims, the
   programs they need and what a pass would not show. Some carry a `worked_program` that totum
   passed: start from it, change the numbers to the person's, and check it again. Try before saying
   nothing could be checked.
4. **Write the program.** A `*.totum.py` file. No imports: totum gives a program its words.
   - Numbers are exact: `exact("0.015")`, never `0.015` (totum refuses floats).
   - Units where they matter: `unknown("R", "m")`, quantities with units.
   - A claim on one line is `assert …`; a named claim is `@theorem def name(): … return <bool>`.
   - Reach a library program with `_kin = use("kinetics")`.
   - Leave a step you cannot do yet as `sorry("what to show")`: it is reported, never passed.
5. **Check it.** `check_claim` with the program, a `claim` in plain words and a `does_not_show`.
   - `passed`: you may report it as checked, with `rests_on`.
   - `failed`: each error has its line. Fix the program or the claim; never weaken a claim just to
     make it pass, and if the claim is false, say so: a refutation counts as much as a proof.
   - `unfinished`: some steps rest on `sorry`. Report those as unknown.
   - `refused`: the program asked for something a claim never needs (imports, files). Rewrite it.
6. **Answer in three parts**, as the skill says.

Need the words of the language? `totum_read docs/specs/language/vocabulary.md`. A first tour:
`totum_read docs/learn.md`.
