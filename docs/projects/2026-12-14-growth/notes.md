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

## 2026-12-14: Sign-In With Solana

The site's half of `docs/plans/siws.md` in `tinyhumansai/pol-golang-backend` (branch `siws`).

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

The site's half of branch `legal` in `tinyhumansai/pol-golang-backend` (`docs/plans/growth.md` section 5).

- Plans are Sponsor ($1,000 a month, $9,000 a year) and Title sponsor (one slot, a month paid once,
  from $20,000). Pro and Max are gone. The page starts on card, monthly; stablecoin may pay by the month.
  The Title card reads `GET /api/sponsors/title` (Available now, Booked until <date>, or being booked),
  and a 409 `title_taken` says someone went first. `TitleSponsorLine` puts "Presented by" under the
  header on every page (SiteFrame's `presenter` slot).
- `/:lang/terms` and `/:lang/privacy`: long text lives in the dictionary (`legal.terms`, `legal.privacy`,
  one entry per section with `body`, `list`, `after`). The operator, governing law, contact email and
  effective date live only in `web/src/modules/legal/lib/identity.ts`; the text says `{operator}`,
  `{law}`, `{email}`. Linked from the footer, the login page and, as "All payments are final and
  non-refundable. See the Terms.", the bounty and sponsor forms. In the sitemap and llms.txt.
- Traffic trend on the sponsor page (`GET /api/stats/traffic?days=30|90`). The only source today is a
  mock: the section then shows "Sample data" and "Live traffic numbers are coming soon." Never show
  those numbers without the badge.
