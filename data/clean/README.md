# data/clean

What the site reads. Each file is checked, shaped and safe to quote.

- `problems.json`: the problem list. **Sample data today**, marked by its `note` field.
- Only the `problems` module reads this folder (`src/modules/problems/lib/get-problems.ts`).
- Changing the shape? Update `src/modules/problems/types.ts` in the same commit.
