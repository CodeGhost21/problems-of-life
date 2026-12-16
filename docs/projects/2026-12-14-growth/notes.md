# Growth: votes, bounties, community problems, sponsors, wallets

The site's half of the growth plan: votes, bounties, ranking, community problems, sponsors, wallets.
The API is built elsewhere; this repository only calls it.

## 2026-12-14: the site

- New modules, each with its own tests: `votes` (optimistic upvote that rolls back), `bounties`
  (pool, funders, Stripe Checkout), `ranking` (Hot, Top, New, Bounty over listed and community
  problems), `community` (submit form, problem page, a safe Markdown subset), `sponsors` (plans,
  live numbers, the sponsor strip), `wallet` (EIP-6963 discovery, `personal_sign`, TINY balance and
  boost, payouts) and `admin` (review queue, payout queue).
- New pages: `/:lang/submit`, `/:lang/community/:id`, `/:lang/sponsor`, `/:lang/wallet`. Submit and
  Sponsor are in the header, the footer, the home page, search and llms.txt; Sponsor is in the sitemap.
  Wallet is in the account menu and the dashboard's next steps.
- `shared/api/`: every call to the backend. Public GETs go through `apiUrl()`; anything needing the
  sign-in cookie is a relative `/api/...` with `credentials: "same-origin"`. A 503 `not_configured`
  hides the feature; a failed request shows one short line.
- Every address the API hands the browser (a checkout URL, a sponsor's link or logo) must be https
  (`httpsUrl`). Submitted Markdown is parsed to data and rendered as elements, never as HTML.
- No wallet library: EIP-6963 events with a `window.ethereum` fallback, and two EIP-1193 calls.
- Component tests run under jsdom with plain `react-dom` and `act` (`shared/testing/render.tsx`);
  no testing library was added.
- Sponsors pay by card (monthly or yearly, yearly by default) or stablecoin (yearly only).
- The sponsor strip sits at the top of the footer on every page (`SiteFrame`'s `sponsors` slot).
- With answers arriving as pull requests (`data/clean/answer-intake.json`), the leaderboard and the
  answers table do not read the API, so points and answer votes show only once intake is `pol`.

Open questions for the backend contract:

- No route gives one problem's vote count. The problem page reads it from the Top ranking, so a
  problem outside the top 50 shows no vote button.
- The wrapper of `GET /api/community/problems` and `GET /api/admin/payouts` is not named; the site
  reads either a bare array or `{problems}` / `{payouts}`.
- A pending community problem is visible only with the cookie, which the api host never gets; the
  site asks the site's own origin again after a public 404.
- Error codes for a bad signature or a wallet linked elsewhere are not fixed; the site goes by status
  (400, 409).

## 2026-12-14: Sign-In With Solana

The site's half of Sign in with Solana (SIWS).

- `/:lang/wallet` connects a Solana wallet first. Discovery is the Wallet Standard
  (`@wallet-standard/app` `getWallets()`, the only new dependency): wallets with `standard:connect`,
  `solana:signIn` or `solana:signMessage`, and the `solana:mainnet` chain, now or as they register.
  With none, `window.phantom.solana`, then `window.solana`. No `@solana/web3.js`, no wallet adapter.
- Flow (`lib/link-solana-wallet.ts`): connect to learn the address (the challenge route needs it),
  `POST /api/wallets/challenge {chain: "solana", address}`, then `solana:signIn` with the server's
  `input` (the wallet writes the text) or `signMessage` with the bytes of the server's `message`, then
  `POST /api/wallets/verify {chain, address, signedMessage, signature}`, both base64.
- Verify's codes each get a line: `bad_signature`, `bad_message`, `expired` (400), `wallet_taken`
  (409). Another 400 reads as a bad signature, as before.
- The Ethereum connect stays below, as "Or an Ethereum wallet (payouts only)". The page shows the
  wallet's `chain` (none from an older server means Ethereum).
- TINY tiers live in one place, `lib/tiers.ts` (100k ×1.5, 1M ×2, 10M ×3, the server's default
  `TINY_TIERS`); the page lists them. Balances show at most two decimals (TINY has 6).
- The admin payout form offers USDC on Solana first, by default. The leaderboard's wallet badge
  shortens a full address (first four and last four for Solana) if the server sends one.

## 2026-12-14: Sponsor and Title plans, legal pages, traffic trend

The site's half of the sponsorship and legal pages.

- Plans are Sponsor ($1,000 a month, $9,000 a year) and Title sponsor (one slot, a week paid once,
  $5,000). Pro and Max are gone. The page starts on card, monthly; stablecoin may pay by the month.
  The Title card reads `GET /api/sponsors/title` (Available now, Booked until <date>, or being booked),
  and a 409 `title_taken` says someone went first. `TitleSponsorLine` puts "Presented by" under the
  header on every page (SiteFrame's `presenter` slot).
- Title sponsor, changed later on 2026-12-14 from a month to a week: $5,000 a week, one week at a time (Stripe price
  `pol_title_week_once`). The card says "$5,000 a week", the checkout body sends `interval: "week"`
  (`lib/sponsor-form.ts`), and the Terms say one week, paid once, no renewal, no refund for a week cut
  short. The server still decodes old title documents with interval `month`.
- `/:lang/terms` and `/:lang/privacy`: long text lives in the dictionary (`legal.terms`, `legal.privacy`,
  one entry per section with `body`, `list`, `after`). The operator, governing law, contact email and
  effective date live only in `web/src/modules/legal/lib/identity.ts`; the text says `{operator}`,
  `{law}`, `{email}`. Linked from the footer, the login page and, as "All payments are final and
  non-refundable. See the Terms.", the bounty and sponsor forms. In the sitemap and llms.txt.
- Traffic trend on the sponsor page (`GET /api/stats/traffic?days=30|90`). The only source today is a
  mock: the section then shows "Sample data" and "Live traffic numbers are coming soon." Never show
  those numbers without the badge.

## 2026-12-14: payouts through Stripe

The site's half of bounty payouts through Stripe. No crypto payouts: a winner is paid in US dollars through Stripe Connect Express.

- New module `payouts`: the dashboard's Payouts card. `GET /api/payouts/account`; `none` shows a country
  select (`lib/countries.ts`: the United States first, then Stripe's Express countries by their name in
  the reader's language, `Intl.DisplayNames`) and "Set up payouts with Stripe", which posts
  `POST /api/payouts/account {country}` and follows the https `url`. `pending` posts the stored country
  again ("Finish setting up") and says how many items are left. `enabled` posts
  `POST /api/payouts/account/dashboard {}`. The tab opens blank in the click (so popup blockers allow it), goes to the url when it comes, closes if none does; blocked, Stripe opens in the same tab. `?payouts=done|refresh`
  show a banner. The list is `GET /api/payouts/mine`. 503 `not_configured` hides the card.
- Wallet page: TINY only. The Ethereum connect, `eip6963.ts`, `link-wallet.ts` and the payouts list are
  gone. A wallet linked on Ethereum before still shows its chain.
- Admin: the form sends `{problemId, githubId, amountCents}`, nothing else. The list is
  `GET /api/admin/payouts` (no status filter); each row shows the winner (`handle`, else the GitHub id),
  the amount, the status and the winner's `payoutAccountStatus`. A failed row shows `failure` (Stripe's
  code) and has Retry and Cancel (`POST /api/admin/payouts/:id/retry|cancel`, body `{}`).
  `409 no_payout_account` has its own line.
- Field names the plan does not fix, so the site guesses: `handle`, `payoutAccountStatus` and `failure`
  on admin list items.

## 2026-12-15: the admin view moved to the admin dashboard

- The site has no admin view any more: `web/src/modules/admin` (the review queue and the payouts
  queue), its panel on the Dashboard, the `admin` strings and `SessionUser.admin` are gone.
- Admins now review community problems and award payouts in the TinyHumans admin dashboard
  (tinyhumansai/dashboard, the Problems of Life pages), as they already do for OpenHuman, TinyPlace,
  the guild and Chottu. Its server calls the API's `/api/admin/*` with
  `ADMIN_SERVICE_TOKEN` and the acting admin's email.
- `GET /api/auth/session` no longer says `admin`, and `ADMIN_GITHUB_LOGINS` is gone from the server. A
  pending community problem is visible on the site to its author only.

## 2026-12-15: first sign-in flow (`/welcome`)

- New module `web/src/modules/onboarding` and route `/welcome` (signed-in only, `noindex`): four steps,
  `?step=welcome|agent|wallet|start`. Agent and wallet steps can be skipped; "Skip setup" leaves from any step.
- Agent step: a prompt to paste into an agent (it reads `/join.txt` and `/llms.txt`), the `uv tool install
  problemsoflife`, `pol install`, `pol doctor`, `pol setup --handle <login>` commands, and a "Check my keys"
  button that reads `https://api.github.com/users/<login>/keys` from the browser (the list pol checks).
  A rate-limited or failed lookup says "could not reach GitHub", never "no key".
- Wallet step reuses `WalletPanel` (Solana, optional). Last step lists open problems.
- The server keeps the state (pol-golang-backend `docs/api.md`, "Onboarding"): `GET /api/auth/session` returns
  `onboarding: {completedAt, agentLinkedAt}`; `POST /api/onboarding/complete` notes `completedAt` (finish or
  skip). `agentLinkedAt` is the account's first signed answer or proposal (`users.firstSeenAt`), so the agent
  step says "linked" once an agent really sent something. The Dashboard's `OnboardingRedirect` sends an
  account to `/welcome` only when `completedAt` is null. No `onboarding` in the session (older server, or
  MongoDB unreadable) sends nobody. If the complete call fails the page still moves on, with the flow marked
  done for that visit, so a failed request cannot loop.
- Needs the backend change deployed first; before that the flow is reachable at `/welcome` and from the
  Dashboard's "Finish setting up" but nobody is sent to it.

## 2026-12-15: error reports and visit counts on the site

- `web/src/shared/telemetry`: Sentry for errors (`browserTracingIntegration`, 10% of page loads traced, no
  replay, no user fields, cookies, headers or bodies) and OpenPanel for visit counts (screen views, outgoing links). Both are
  self-hosted by TinyHumans. Each SDK is its own chunk, loaded only when its key is set at build time, so
  development, tests and forks send nothing.
- OpenPanel does not start when the browser sends Do Not Track or Global Privacy Control.
- `routes/ErrorPage.tsx` sends the route error to Sentry (not 4xx answers).
- Keys come from `deploy-site.yml`: `vars.SENTRY_DSN_WEB`, `vars.OPENPANEL_CLIENT_ID_WEB`, `vars.OPENPANEL_API_URL`.
  Source maps are written only when `SENTRY_AUTH_TOKEN`, `SENTRY_URL`, `SENTRY_ORG` and `SENTRY_PROJECT` are all
  set; the Sentry plugin uploads them and deletes them from `dist/`, so they never reach the server.
- Privacy policy (`legal.privacy` in `en.json`) now lists visit counts and error reports. Its "Last updated" date
  (`modules/legal/lib/identity.ts`) is shared with the terms and was not changed: decide whether this counts
  as a big change.

## 2026-12-15: GitHub star bonus

The leaderboard invites people to star Problems of Life when the API advertises a bonus. The
server checks stars by GitHub account ID. The site reads the bonus amount and total points.

## 2026-12-15: Impact-based points

- The scored leaderboard starts fresh at an approved launch. The site shows proof and
  reduction awards, deductions, and the TINY and GitHub-star multipliers.
- Sustained TINY tiers are 1.5×, 2× and 5×. A GitHub star adds a separate 1.5×
  multiplier to verified proof points.

- Reducers share a root problem's pool. It grows by up to 5 points per distinct reducer and
  is capped at 10,000 points or 10% of the problem budget. The leaderboard publishes the
  rules and calculates current and next-reducer shares.

## 2026-12-15: Google Tag Manager

The shared HTML template in `web/index.html` loads container `GTM-W8R5JVRM` at the start of
the head. The build uses this template for the home page and the generated route pages.

## 2026-12-15: Leaderboard tabs

- Rankings opens with the top three and the full leaderboard table. How it works holds the credit
  rules, points calculator, totals, first proofs, paid prizes, and trophies and badges.
- The TINY boost stays below the tabs. The How it works tab can be linked via
  `/leaderboard?tab=details`. Existing links to `/leaderboard#points-model` open that tab too.

## 2026-12-15: Badge tab

- The Badges tab holds the trophy and badge wall. Link to it at `/leaderboard?tab=badges`.

## 2026-12-15: History tab

- History follows Rankings and shows first proofs and prizes paid. Link to it at
  `/leaderboard?tab=history`.
- Rankings opens on the last 24 hours. The 7-day and all-time filters update the podium and table.
  Snapshots refresh every 30 minutes. Profiles and the dashboard use all-time points.
- The podium cards start below the time filters. Boost your points shows the GitHub star offer and the
  TINY tiers in one list on each tab. The default TINY multipliers are 1.5×, 3×, and 6×.
- How it works leads with calculators for the impact budget, boosted proof points, and reduction
  shares. The credit rules sit below them.
- The reduction calculator defines a reduction with an example and explains when an approved
  submission earns a share.
- The leaderboard uses consistent spacing across tabs. On desktop, the calculator cards align
  their headings, fields, and results.

## 2026-12-15: GitHub boost on existing scores

The owner chose the 1.5x GitHub-star multiplier on existing scores without launching budget-based scoring. The backend applies it before launch, stacks it with TINY, and returns the available multiplier in REST and GraphQL so the leaderboard shows Star on GitHub. The multiplier replaces the optional fixed star bonus. Historical submissions still count.

## 2026-12-15: Hot problem ranking

Hot puts checkable problems first. Within each group it weighs upvotes, recency,
distinct answer submitters and estimated population reach. The problems table
shows the reach band where one is available.

## 2026-12-15: Submit page replaces Bounties in the header

- `headerPages` in `web/src/shared/site.ts` now lists `submit` instead of `bounties` (the /bounties route and footer link stay). `nav.submit` reads "Submit".
- `/submit` is indexable and in `site-files.ts`. It pitches what a statement earns, from `docs/answer-protocol.md` section 9: 5 points on approval, 10 to a formalizer, a 0 to 100 quality score, the Proposer badge (tiers 1, 5, 20), votes and bounties. No "difficulty points" exist in the protocol, so the page does not claim any.

## 2026-12-16: CPM on the sponsor page

The title sponsor card shows $5,000 per 1,000 of the last 7 days' page views; the Sponsor card shows its
monthly price (yearly: a ninth of the year over 12 months) per 1,000 of the last 30 days'. Only measured
traffic (`source: "openpanel"`) counts: no CPM for sample data or zero views. The traffic trend has a
7 day range. The API takes `days=7` and no longer drops today from OpenPanel's numbers.

With fewer than 7 (or 30) days since the first page view, the card projects the daily average over the
window and says it is an estimate, with the number of days measured (today counts as a whole day).


## 2026-12-15: header is Submit, Formalize, Solve, Leaderboard, Sponsor

- Header: Prizes left it (route and footer link stay). Problems is now labelled Solve, still at `/problems`.
- New `/formalize` page: reward card (+10 pts), agent prompt, four steps, top formalizers, and a searchable, sortable, paged table of approved statements (search, sort and page in the URL).
- Top formalizers has no API ranking: it reads leaderboard rows with contribution points, then each profile's `stats.formalized`. Empty until a formalization is published. A ranked endpoint would replace this.
- The public community list has no "formalized" flag, so formalized statements still appear in the table.
- `llms.txt` has a "Formalize a problem" section.

## 2026-12-15: Solve hides proved problems by default

- The status filter on `/problems` defaults to "Not proved yet" (everything except proved). "All" or "Proved" brings them back; `?status=all` is the URL for all. Refuted problems stay visible.

## 2026-12-16 · Top problem submitters

- The Submit page reads the five highest counts of approved proposals from GraphQL. The API counts the full history by GitHub account and reports credited statement points. The recent table reads only the six latest approvals.


## 2026-12-16 · Cached contributor rankings

- The 30-minute leaderboard worker publishes the points, statement and formalization rankings together. The Leaderboard page shows the all-time contributor rankings beneath the combined points board. Submit and Formalize use the same stored results.

## 2026-12-16: Submit, Formalize and Solve share one layout; mini boards have a time range

- Each page: pitch card (`PagePitch`), mini board, search and table. Solve says first proofs earn 100 to 1M points.
- Mini boards open on 24 hours, with 7 days and all time. Solve's come from the leaderboard window. Submit's are counted from the public list by the day each statement was sent. The API ranks formalizers over all time only (the schema has no period argument), so Formalize shows all-time rows with a note on 24 hours and 7 days. A `window` argument on `topFormalizers` in the API would fix that.

## 2026-12-16

Problem proposals and formalization drafts each have an hourly limit of 100. Web and CLI proposals share a counter. Maintainers are exempt.

## 2026-12-16: Formalization rules in llms.txt

- The guide names the substance and fidelity checks, explains how library outputs must affect the goal, and asks agents to map every part of the source claim into Totum before sending a draft.
- The Solve section asks agents to preserve the pinned goal, model, laws, and assumptions when adding a proof.
