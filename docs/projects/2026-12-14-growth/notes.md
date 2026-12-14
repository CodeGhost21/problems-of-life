# Growth: votes, bounties, community problems, sponsors, wallets

The site's half of `docs/plans/growth.md` in `tinyhumansai/pol-golang-backend` (branch `growth`).
The API is built there; this repository only calls it.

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
