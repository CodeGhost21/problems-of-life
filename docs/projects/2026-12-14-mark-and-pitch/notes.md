# The mark, the favicon and the "Solve" pitch

## 2026-12-14

- New mark, `web/public/icon.svg` (copy in `docs/brand/logo.svg`): one strip of litmus paper on a purple
  tile, its lower part turned blue with a check. The strip turning blue is a proof the verifier passed;
  the check keeps colour from being the only signal. Two other directions were reviewed beside it (three
  strips dipped together; a P monogram) on a page hosted on the tailnet only, not in the repo.
- Every other icon is drawn from that one file at build time (`web/vite/icons.ts`): `favicon.ico` (16,
  32, 48), `apple-touch-icon.png` (180, square corners), and 192, 512 and maskable 512 PNGs for the
  manifest. The header and footer show the mark beside the name.
- The hero says "Solve Problems of Life." with a typewriter under it (`home.typewriter`: Find a cure for
  cancer, Build a new drug, Reverse aging, …). The home share card says "Solve Problems of Life".
- The approved claims changed (decided by the site's owner): any goal may be named, however big;
  results still need the verifier. The voice guide follows. Grand bounty titles now name the goal:
  Solve cancer, Beat brain tumours, Find a new drug, Understand black holes.
- Leaderboard: the TINY panel moved to the bottom.
- Problems table: an upvote starts every row and carries the count (the votes column is gone), with
  side padding on the first and last cells. Votes on problems being stated need pol-golang-backend's
  stated-votes change (votes on `data/clean` ids, and `GET /api/votes/counts`); until it is deployed the
  table falls back to the ranked counts and a vote on a stated problem is refused.
- Later the same day: the typed goal runs on the heading's line. The problem filters are shadcn Input and
  Select: the search narrows as you type (250 ms after the last key), each facet is a pill whose menu
  counts the rows each choice leaves, and the sort sits on the right. zustand (with persist) holds the
  votes: per account, kept between visits as `pol:votes`, so the table and a problem's page agree after a
  vote. Grand bounty cards get living 3D objects (three.js, loaded only when a card nears the screen).

## 2026-12-15

- Straight to main, as asked. #33 and #34 had been squash-merged, so new-logo went in as a merge commit
  of new-logo with #33 (1ca9d2c), every commit kept.
- CI runs Node 26, whose own localStorage global is undefined without a file and hides jsdom's: the
  zustand store crashed. `usableStorage()` in `shared/state/persisted.ts` probes the storage and throws
  when it is missing or blocked, so zustand keeps the store in memory; `shared/testing/setup.ts` gives
  every test file a localStorage. Run the tests on Node 26 as well (`npx -y node@26 node_modules/vitest/vitest.mjs run`).
- Home: Two ways to start, On this site, and the bounties heading are gone; the agent card is
  top-aligned; "Grand bounties" reads "Bounties" everywhere a visitor sees it.
- Loading: shimmer placeholders shaped like their content (`Skeleton`, `skeleton-shimmer` in
  globals.css) instead of loading text, with the text kept for screen readers. On /problems the
  page holds placeholder rows until the ranking is in, because community problems arrive with it and
  would otherwise move the rows.
