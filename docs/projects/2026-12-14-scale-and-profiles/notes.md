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
  pol-golang-backend#4.
- Home page: site numbers, most-voted problems, biggest bounties, the top five with profile and GitHub
  links.
- Reductions: `docs/reductions.md`, `skills/add-a-reduction/`, data checks in `web/scripts/check-problems.ts`
  and a totum check in `verifier/check_reduction.py` (tests: `verifier/test_check_reduction.py`), run by
  the `test` workflow. totum's `Evidence` lists the gaps each theorem rests on, which is how the checker
  knows the parent's theorem uses every gap.
- pol-golang-backend#4 merged (1edc59a) and deployed. The `/share/` location is live in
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
