# Public queue

## 2026-12-17: proposal table retry

The proposal table replaced the formalize queue. It now shows an error and retry button when its
GraphQL page cannot load, keeping the queue's recovery on both Submit and Formalize.

## 2026-12-16

The owner wants everything in flight to be public: problems sent for review, formalizations, answers
waiting for a check, and the reviews and payouts after them.

- API: `GET /api/queue` (pol-golang-backend `docs/api.md`, "The public queue"). No sign-in, kept 15 seconds.
- Site: `/queue` (`web/src/modules/queue/`), linked from the footer. Groups by stage, filters by kind, asks
  again every 30 seconds. It reads the REST route through `getPublic`, not GraphQL: the queue is one small
  list that changes by the minute, and the persisted-query cache would hold it longer than that.
- A pending proposal's page (`/community/<id>`) is now public too. A proposal that screening blocked or
  found personal data in is only counted ("held back") and its page stays private to its author.
- Never shown: screening categories, scores and reasons, admin notes, emails, answer files and logs,
  payout amounts and recipients, sanctions and appeals.

The site deploy now starts the backend's EKS release. That release builds
frontend main into the production image and reports its result back to the
site workflow.

## 2026-12-16: old proposed-problem links redirect

Proposed problems moved from `/community/<id>` to `/problems/proposed/<id>` (one pipeline, no
"community" problems), and shared links broke. `deploy/nginx-site.conf` now sends `/community/<id>`
(query kept) to `/problems/proposed/<id>`, `/cards/community/<id>.png` to `/cards/proposed/<id>.png`, and
`/community` to `/problems?source=proposed`, all 301. `deploy/test-nginx.sh` runs the config in the site's
nginx image and checks them; CI runs it as the `nginx` job.

## 2026-12-16: queue page redesigned as pipelines

- `/queue` now opens with one row per pipeline (problems, formalizations, answers, points reviews, payouts). Each row
  shows its stages in the order work moves through them, with a count, a bar against the busiest stage and the age of
  the oldest listed item. Clicking a row filters the list below it; the rows stay whole while the list is filtered.
- Same `GET /api/queue`, no API change. "Oldest" comes from the listed items (oldest first), so it is missing for a
  stage none of whose items are in the first 200.
- Stage order is in `web/src/modules/queue/lib/pipelines.ts`; a new stage key needs a line there and in `queue.stages`.

## 2026-12-18: pipeline stats on the queue page

The owner said the queue page was raw: it showed only what is in flight. It now opens with "What went
through", from `GET /api/queue/stats` (pol-golang-backend `docs/api.md`, "Pipeline stats"; REST through
`getPublic`, like the queue).

- Range: presets 7 days, 30 days, 90 days, 1 year, all time (731 days, the API's limit), or two dates; group
  by day, week, month or Auto (the API picks; the page says which). Kept in the address as
  `?from=&to=&bucket=`, beside `?lang=`. Days are off for ranges over 366 days. The last answer stays on screen,
  dimmed, while a new range loads.
- Per kind (problems, formalizations, answers): sent, each outcome with its share of sent, the pass rate among
  those decided, repaired formalizations, median and 9-in-10 decision times.
- A stacked bar chart per kind over time (CSS, no chart library), a legend, numbers on hover and keyboard
  focus, and a table of the same numbers under it.
- Who sent them: the API's top 100 handles, linked to `/u/<handle>`, one kind or all, sortable, searchable,
  with `peopleTotal` and `unattributed` in a line above.
- New tokens `--outcome-*` in `tokens.css` (`docs/brand/2026-12-11-colours.md`). Code in
  `web/src/modules/queue/` (`QueueStats`, `lib/stats.ts`, `lib/stats-range.ts`).
