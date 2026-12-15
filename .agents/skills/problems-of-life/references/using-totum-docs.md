# Using totum's docs

`totum_docs` searches totum's documentation at the release the judges pin, section by section.
`totum_read` reads a page, or one section with `page#anchor`.

| You need | Read |
|---|---|
| A first tour | `docs/learn.md` |
| Every word of the language | `docs/specs/language/vocabulary.md` |
| Numbers, units, error bounds | `docs/specs/language/numbers.md` |
| How a claim passes, and what it rests on | `docs/specs/language/claims.md` |
| Laws and their ranges | `docs/specs/language/laws.md`, `docs/specs/ranges.md` |
| What totum does not do | `docs/specs/language/limits.md` |
| The whole library on one map | `docs/specs/world.md` |
| Proofs for every case (needed to answer a listed problem) | `docs/prove.md`, `docs/specs/every-case.md` |
| Leaving a step open | `docs/specs/sorry.md` |
| The command and its options | `docs/specs/command.md` |

When totum names an error, search its words: `totum_docs` "rounded float", "not balanced", "out of
range". Pages are fetched from GitHub on first use and cached; offline, cached pages still work.
