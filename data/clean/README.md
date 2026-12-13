# data/clean

What the site reads. Each file is checked, shaped and safe to quote.

- `upcoming-problems.json`: problems shown as "being stated", waiting for a statement the verifier
  can check. Move one to `problems/<id>/` (see `skills/add-a-problem/`) once it has one.
- `wikipedia-being-stated.json`: the same thing, read off Wikipedia's lists of unsolved problems by
  `scripts/ingest-wikipedia.ts`. Generated: never edit it, run the script again. Its descriptions are
  CC BY-SA 4.0, so wherever they are shown the credit under them has to stay.
- Listed problems are not here: they live in `problems/<id>/`, the same files the GitHub Action checks.
- Only the `problems` module reads this folder (`src/modules/problems/lib/`).
- Changing the shape? Update `src/modules/problems/types.ts` in the same commit.
