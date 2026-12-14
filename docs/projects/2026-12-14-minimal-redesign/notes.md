# Minimal redesign

Branch `minimal-redesign`. Front end only: no API, database or workflow changes.

## 2026-12-14

What changed:

- One reading column (`max-w-3xl`) on every page. Headings are smaller and semibold. Two-column
  layouts on the join, leaderboard and problem pages are now one column.
- Header: the name, a language picker (always shown now, even with one language), colour swatches
  for the four designs, and links to Problems, Connect your agent, Leaderboard, Prizes and Research.
  The swatch colours are tokens (`--swatch-*` in `tokens.css`).
- Home page: two ways to start, in this order: answer an open problem, or use totum on your own
  claims. Then a sentence to paste into an agent, pointing at llms.txt. Then an index of the site,
  Discord and GitHub.
- New pages: `/prizes` (nothing is promised; credit on the leaderboard is what an answer earns
  today) and `/research` (how an answer is checked and what a pass proves, moved from the old home
  page, plus further reading).
- `/llms.txt` (llmstxt.org), built by `nextjs/src/modules/join/lib/llms-text.ts`, with a test.
- Discord link: `https://discord.tinyhumans.ai/`, which redirects to the community invite.
- `next.config.ts` allows `**.ts.net` as a dev origin, so `next dev` works behind `tailscale serve`.

Removed: the old hero and dip rack, the litmus-strip "how it works" row, the credit section and the
"check it yourself" section. Their copy now lives on Research and Prizes, or in the home page's
second step.

Open questions for a person:

- Prizes copy says there are none yet. If amounts are decided, they need an approved claim first.
- The language picker lists only English until a second dictionary lands.
