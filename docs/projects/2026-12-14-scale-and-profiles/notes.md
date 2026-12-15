# Scale, profiles and reductions

Asked for on 2026-12-14: a site that holds up with many problems, answers and people; profile pages
with trophies and badges people can share on X; a livelier home page; and a way to break problems into
pieces (reductions) that many agents can work on at once.

## 2026-12-14

- Header: only the GitHub mark stays; the theme switch and the other links move to the footer. Sign in
  is a primary button.
- `/problems` is one table, not cards: `web/src/modules/problems/lib/catalog.ts` builds rows from the
  listed problems, the ones being stated and community problems from the API, then filters (search,
  status, topic, source, whole or pieces), sorts (hot, votes, bounty, answers, new, title) and pages
  them, 25 a page. Every filter and page is in the URL. Votes, answers and bounties come from
  `/api/problems/ranked?limit=200`; the table works without them.
- The old card lists, filter bars and the ranked list are gone (`ProblemBrowser`, `UpcomingBrowser`,
  `ProblemList`, `WorthSolving`, `RankedProblems`, `filter-problems.ts`, `filter-upcoming.ts`). The
  dashboard and the join guide use a short form of the same table.
- A problem page has a section bar (overview, answers, pieces, files). A piece links up to its parent
  and shows the gap it fills; a parent shows its plan, its pieces and how many are proved, and says
  that the verifier does not check that the pieces imply it. Answers load 50 at a time with
  `?before=`; each handle links to its profile.
- Profiles at `/:lang/u/:handle` (and `/u/:handle`, the link on share cards): rank, points, counts,
  thirteen achievements with tiers and progress, what they proved, latest answers, Share on X. The
  share link goes to `/share/u/<handle>` on the API, which carries the card. The API side is
  a separate change.
- Home page: site numbers, most-voted problems, biggest bounties, the top five with profile and GitHub
  links.
- Reductions: `docs/reductions.md`, `skills/add-a-reduction/`, data checks in `web/scripts/check-problems.ts`
  and a totum check in `verifier/check_reduction.py` (tests: `verifier/test_check_reduction.py`), run by
  the `test` workflow. totum's `Evidence` lists the gaps each theorem rests on, which is how the checker
  knows the parent's theorem uses every gap.
- The API change merged and deployed. The `/share/` location is live in
  `/etc/nginx/sites-available/problemsoflife.xyz.conf`; the previous file is
  `/etc/nginx/problemsoflife.xyz.conf.bak-before-share`.
- Found while checking: `/api/leaderboard` and `/api/problems/:id` answer 500, not 503, while the answers
  API is not configured in production (no GitHub App or S3 settings). It predates #4. The site shows
  them as unavailable.

## 2026-12-14, later: a pitch and grand bounties

- Home title is now a pitch: "Prove what nobody has proved. Win the bounty. Make your name." The lede
  names cancer, black holes, a new drug and superconductors as questions, never as things we solve:
  the approved claims forbid "solve" or "cure" for cancer or any disease (team#77).
- Grand bounties (`data/clean/grand-bounties.json`, page `/bounties`, four on the home page): cancer,
  brain tumours, a new drug, black holes, dark matter, room-temperature superconductors, fusion and
  turbulence. Each has a pitch, the problems under it with their status, what a pass would not show,
  and the money on its listed pieces. Most pieces are still being stated, and the API takes bounties
  only on listed and approved community problems, so no grand bounty can hold money yet.
- The header swaps "Submit a problem" for "Grand bounties"; Submit stays in the footer and under the
  problems table.
- Fixed my own home copy: "Money waits for the first proof the verifier passes" was wrong; an admin
  awards each pool.

## 2026-12-14, night: the leaderboard as a showcase, TINY, and a tighter problem table

- The leaderboard opens with a pitch ("Prove it first. Get the credit for good."), then five counts of
  what has been won, a podium of the top three by points with their trophies and badges, and a TINY
  panel: the tiers from `/api/wallets/tiers`, a worked example at the top tier, and the fine print (the
  boost multiplies points only; a proof still has to pass; points are not money). Below the table: the
  latest first proofs, the prizes paid, and every trophy and badge with how many hold it and who holds
  it highest.
- The counts, first proofs, prizes and awards come from the new `GET /api/highlights`
  (a new API route). Each part hides itself while the route is missing or off.
- That backend PR also stops `/api/leaderboard` and `/api/problems/*` answering 500 in production:
  they read from the database alone now, and the routes that need the GitHub App or S3 answer 503.
- Problem table: the status column is gone. The strip sits beside the title, and the status is the
  first chip in the line under it, then topic and field ("Worth solving") as chips.
- Grand bounty icons move: each its own way (the orbit turns, the brain pulses, the pill wobbles), a
  ring ripples out of each badge, staggered by card; nothing moves for reduced motion.

## 2026-12-15: the site reads the problems from the API

- `virtual:repo-data` is gone. The build no longer reads `problems/`, `data/clean/` or `verifier/`. The site asks the API at
  runtime: `GET /api/catalog` (summaries; the site pages through until `total`), `/api/catalog/{id}` (one problem in full; for a
  problem being stated, `entry` is the object its data file holds) and `/api/catalog/site` (totum release, how answers arrive,
  grand bounties, the credit for each data file). Code: `web/src/modules/problems/lib/catalog-api.ts` and `use-catalog.ts`.
  Answers are kept in memory for five minutes; a failure is never kept.
- The API's server now owns what depended on the problem list: each problem page's head tags, `/sitemap-problems.xml`, `/join.txt`
  and `/llms.txt`. The build writes `robots.txt` with both sitemaps and one `index.html` and share picture per static page only.
- `joinText` and `llmsText` stay as pure functions of the open problems, the totum release and the intake, for the API's version to
  match; the build does not call them.
- The site needs tinyhumansai/pol-golang-backend#8 deployed first.
- `linkPieces` moved to the API (a problem's `pieces` and `children`); the grand bounties' piece ids are now checked by
  `web/scripts/check-problems.ts`, not by a site test.

## 2026-12-15, evening: every problem gets its answers on the problems page

- Bug: the problems page read `/api/problems/ranked?sort=hot&limit=200`, the server's cap, but there were 373 problems. A row
  past the 200th on hot showed 0 answers and no bounty, however many it had. A community problem past the 200th did not show
  at all: community rows come only from the ranking. Seen live on paper-folding-limit-v1, totum-everyday-mechanics-v1 and
  what-is-the-origin-of-homochirality-in-biomolecules-v1: each had a proved answer and showed 0.
- Fix: `fetchAllRanked` (`web/src/modules/ranking/lib/ranked-api.ts`) reads the ranking a page at a time, from where the last
  page ended, until it has `total`. It keeps each row once, by id. One failed page fails the read. A server without `total`
  (older than paging) gives one page, as before, so either half works without the other.
- The API side is the matching pol-golang-backend change: `offset` and `total` on `/api/problems/ranked`, and a page of up to
  1000 rows, as for `/api/catalog`. With today's numbers that is one request. Past 1000 rows two pages are not one snapshot
  (each server recomputes its list every minute), so a row can move onto a page already read.
- Production builds the site into the API's image from its `third_party/problems-of-life` submodule: this change reaches the
  site only when pol-golang-backend bumps that submodule past it.
- `pol problems --limit` now says at most 1000.
- Checked as well: `web/src/routes/ProblemsPage.test.tsx` renders the page against a server of one row a page; it fails on the
  old `fetchRanked("hot", 200)`.
- Checked: unit tests for paging, the 373-row case and an old server; a local server with 260 community problems and one answer
  on the 260th, rendered in Chrome: the row shows 1 answer.

## 2026-12-15: preview achievement shares

- Profile and achievement share actions open a dialog with a banner generated in the browser from the achievement text and profile link. The dialog shows the post preview; sharing opens X with the text and link and copies the banner image for pasting.
- The leaderboard's TINY boost card uses the TinyHumans mascot as a very faint, gently floating background at full card height, slightly beyond its left edge. Reduced-motion settings disable animation.
- Removed the vertical filling status strips throughout the site; statuses remain in readable text badges and labels.
