# Site speed

Why problemsoflife.xyz loaded slowly from India, and what changed here.

## 2026-12-15: measured, and two changes to the site

How it was measured: headless Chrome loading the live site, network events read over the DevTools
protocol, plus `curl` timings, from India.

What we found:

- The server is fast: its own logs over 15 minutes gave a median of 2 ms and 90% under 29 ms. The
  database is small (12 answers, 9 votes, 157 listed problems). Slow requests were network time.
- Cloudflare served India from its Madrid and Paris edges (`cf-ray` ...-MAD and ...-CDG), not Mumbai.
  Even a cached file took 4 s at about 62 KB/s; the home page took about 7.5 s to finish.
- Steven then moved the built files to CloudFront (`static.problemsoflife.xyz`, Mumbai edge `BOM78`).
  The first script now arrives in about 0.3 s instead of 2.6 to 3.7 s, and the home page finishes in
  about 4.7 to 5.1 s. The page itself (`problemsoflife.xyz`, about 3 s) and the API
  (`api.problemsoflife.xyz`, about 1 to 1.3 s) still go through Cloudflare's Madrid and Paris edges.
- The first script was 261.1 KB gzipped (main at 82860b8). The barrel `index.ts` imports pulled most
  modules into it, so every page carried the code of the others.
- The API is on its own host, so the first API call opened a second connection (DNS and TLS, about
  0.35 to 0.45 s through Cloudflare) only after the script had run.

What changed:

- `web/package.json` `sideEffects` (CSS, `main.tsx`, `fonts.ts`): the build now drops what an `index.ts`
  exports but nothing uses. The first script went from 802.2 KB to 575.1 KB (261.1 KB to 188.9 KB
  gzipped); each page's code now comes with that page. With the files on CloudFront in Mumbai this
  saves little on a good connection, more on a slow phone. `AGENTS.md` says to list any new file that
  is imported only for what it does on load. `main.tsx` registers the stale-chunk handler itself, so it
  stays.
- `web/vite/defines.ts`: every page preconnects to `API_URL`, so the browser opens that connection while
  the script downloads. The GraphQL reads are plain GETs without cookies, so `crossorigin` is anonymous.

Checked on a local build against the live API: tsc, eslint, `npm run check`, 407 tests and the build
pass; 14 pages load with no script errors, and their screenshots match the build before the change
(home and bounties differ only where the orbs move).

Tried and dropped as not worth it (patches kept outside the repo): starting each page's API requests
from the router before the page's code loads (main now does this for the home page with GraphQL),
loading the orb's code early (it would compete with the data on a slow link), and, in the API, serving
cached answers past their lifetime while reloading them and gzipping at the origin (the server is
already fast, and stale answers would come back).

Not done, for later:

- Put `problemsoflife.xyz` and `api.problemsoflife.xyz` on CloudFront too (the load balancer as origin,
  DNS only in Cloudflare): no cache and cookies forwarded on `/api/auth/*`, CORS kept on `/api/*`, HTML
  not cached for long. That is the largest part left.

## 2026-12-16: the proposal table on /submit and /formalize asks one page

What we measured in production from India: each API round trip costs about 250 to 350 ms; the Go
handlers take 1 to 5 ms. `ProposalTable` read every approved statement with
`GET /api/problems/proposed?limit=200&offset=N`, one page after another (`readAllApproved`), until all
of them were on the client (about 1,400 rows, 520 KB), then searched, sorted and paged them in the
browser. On /submit `SubmitBoard` did the same read again for its 24h and 7d boards: two hooks
(`useWaitingStatements`) with the same key, but `useApiData` shares nothing, so two separate runs of
about eight requests each, about 16 in all and about 3 s.

What changed:

- The API has two GraphQL fields that are not REST routes (pol-golang-backend `docs/api.md`, GraphQL):
  `proposedProblemTable(q, tag, sort, page, pageSize)` answers one page, the total, the page count and the
  tag counts from one MongoDB aggregation (`$match` on the `by_status` index, then `$facet`), and
  `recentProblemSubmitters(window)` counts the 24h and 7d boards.
- The site asks `ProposalTable` (`modules/proposals/graphql/proposal-table.graphql`) once per view, and
  again only when the page, the sort, the tag or the search changes; the search waits 300 ms after the
  last key, and the rows on screen stay while the next page loads. `SubmitActivity` now holds the
  all-time, 24h and 7d boards, so switching the range asks nothing; its unused `recent` rows are gone.
- The table and the board are below the pitch: each asks only when it comes within 300 px of the
  viewport (`modules/proposals/lib/near-viewport.ts`, IntersectionObserver).
- Requests for the statements: /submit from 17 (SubmitActivity and two runs of eight REST reads) to 2
  (SubmitActivity, ProposalTable); /formalize from 9 to 2 (TopFormalizers, ProposalTable). The table's
  answer is one page of 10 rows of six fields plus at most 100 tag counts: a few KB instead of about
  520 KB (on /submit about 1 MB, read twice).
- Not split with `React.lazy`: the table's parts (Table, Select, Pager) are shared design-system parts
  the page already loads, so a separate chunk would add a request and save little.
- The REST list is unchanged; `pol` keeps reading it.

## 2026-12-16: one page of the problems table, and a lighter problem page

Measured from a browser in India, every API round trip is 250 to 350 ms and the Go handlers 1 to 5 ms,
so the number of requests and their order matter most, then the bytes.

`/problems` before: GraphQL `ProblemsPage` (the catalog, 717 problems, and the first 1,000 of 2,137
ranked rows) then `RankedProblems` twice, one after the other, for rows 1,000 to 2,137. The "asked
twice" in the network panel was those two further pages: there were more than 1,000 rows. Together
994 KB of JSON (286 KB gzipped) and three round trips, to show 25 rows, of which 1,420 rows were
proposed problems the default view hides.

`/problems` now: one `ProblemsPage` with the URL's filters as variables. The API's new GraphQL field
`problemTable` (pol-golang-backend `internal/proposals/table.go`) filters, sorts, counts the facets and
cuts the page of 25 (about 13 KB of JSON for 25 rows of production-sized text, against 994 KB), with
the rules `lib/catalog.ts` had; their tests moved with them. A filter or a page
is one more request (the server's response cache keeps each for 30 s), and the last page stays up,
marked busy, while it comes. The mini board of solvers asks for `LeaderboardRows` only when it nears the
screen (`shared/lazy`, `useNearViewport`). `fetchAllRanked` and the `RankedProblems` query are gone; the
API keeps their old texts so open tabs still work.

The problem page before: `ProblemPage` read the whole catalog (`catalog(limit: 1000)`, about 100 KB of
its 131 KB) to name a parent and the pieces, and the newest answers, the points and the bounty, which
sit behind closed tabs. Now it asks `related` (the parent and the pieces) and only what the first screen
shows; the answers, points and bounty ask for themselves when their tab opens. Its MongoDB reads were
already batched (no read per answer or per account): on a cold cache, 10 commands, all on indexes.

Checked: tsc, eslint, `npm run check`, `npm test` (444 tests) and the build pass; the API's `make check`.
