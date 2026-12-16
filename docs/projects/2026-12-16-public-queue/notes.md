# Public queue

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
