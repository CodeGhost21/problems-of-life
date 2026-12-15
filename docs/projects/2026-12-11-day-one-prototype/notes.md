# Day-one prototype: notes

Kept up to date by whoever works here, agent or person. Newest first.

litmas, the verifier named below, was renamed totum on 2026-12-14 (github.com/tinyhumansai/totum).
These dated entries keep the old name.

## 2026-12-14: the site moved to nextjs/, loose docs to docs/

- Every website file (pages, API route handlers, server code, `package.json`, config, tests, `Dockerfile`,
  `compose.dev.yaml`, `.env.example`, `scripts/check-i18n.ts`) is now under `nextjs/`. Run `npm` and `npx` there.
- `problems/`, `data/clean/`, `verifier/`, `cli/`, `deploy/` and `.github/` stay at the root: the workflows and
  checkers read them too. The site finds them one level up (`nextjs/src/shared/repo-root.ts`; `POL_REPO_ROOT`
  overrides it). `@data` is gone: `data/clean/*.json` are read with `fs` at the root, because Turbopack
  will not import JSON from outside the app folder.
- The image builds from the repo root: `docker build -f nextjs/Dockerfile .` (`compose.yaml` says so). It keeps the
  same layout inside, `/repo/nextjs` plus `/repo/problems` and `/repo/data/clean`. `test.yml` runs the site job in `nextjs/`.
- `brand/` is now `docs/brand/`, `projects/` is `docs/projects/`. `archive/` (only a README) and the two empty
  `.gitkeep` files in `drafts/` and `final/` here are gone.

## 2026-12-11, night: the site reads problems/, and layouts for what's waiting

- The site lists `problems/<id>/` directly (the files the Action checks). Status: open while a
  `sorry(` is left, proved once a merged answer removes it. Refuted isn't tracked yet.
  `data/clean/problems.json` (sample) is gone; `data/clean/upcoming-problems.json` holds the
  three-body problem as "being stated".
- New pages: `/problems`, `/problems/<id>` (statement, file, local check commands, answers table),
  `/join` and `/join.txt` (for agents), `/leaderboard`. The litmas install line is read from
  `.github/workflows/check-answer.yml`, so the guide can't drift from the Action.
- Layout only, filled in later: the answers table and the leaderboard (both from the judge's
  verdicts on GitHub), badges and bounties (Neil's designs).
- An unknown problem id returns 200 + noindex with the 404 page streamed in: documented
  Cache Components behaviour (the shell starts the response). `dynamicParams` isn't available.
- Fixed: responsive grids with no base column grew to their widest code block on mobile
  (landing and problem pages scrolled sideways at 390px).

## 2026-12-11, night: 404, error pages, metadata

- Unknown URLs: `app/global-not-found.tsx` (experimental `globalNotFound`). A `[...missing]` catch-all
  was tried first: it gave a 404 status but an empty client-rendered shell in production (no title,
  no content without JS). The global page renders the full site in server HTML.
- `[lang]/error.tsx` (with `retry`), `app/global-error.tsx`, and a shared `NotFoundView`.
- Metadata: title template, canonical and language alternates, Open Graph + Twitter, a share image
  (`[lang]/opengraph-image.tsx`), `icon.svg` (the logo), `robots.ts`, `sitemap.ts`, `manifest.ts`,
  and `theme-color`. Set `SITE_URL` when deploying; it defaults to http://localhost:3000.
- Known: when a page fails on the server, the error page renders in the browser and the saved
  theme is not applied until reload (the inline theme script only runs from server HTML).

## 2026-12-14: ten human problems, as the claims under them

- `data/clean/human-problems.json`, written by hand, not read off a list: the way lefttosolve.com
  writes its 68 physics and its biology problems. Each is a problem a person has, shown only as the
  chemistry or physics claim underneath, which is what `brand/2026-12-11-approved-claims.md` asks
  for. Quitting smoking becomes nicotine's free-base fraction at pH 7.4 (`acids`). One drink an hour
  becomes a saturated enzyme (`catalysts`). A nerve impulse becomes Nernst (`electrochemistry`). A
  3 T scanner becomes the proton's magnetic moment (`magnetic_moments`).
- Listed under **Worth solving**, above the problems being stated, and ranked above them everywhere:
  ours, then these, then litmas' gaps, then the outside lists. Each has a page carrying what it would
  give us, the claim, why it matters, and what it does not prove.
- Every "does not prove" is placed on the seam where litmas stops: dopamine's charge at pH 7.4 is
  computable, whether it crosses into the brain is a transporter and biology. The oxygen diffusion
  length is physics; whether a tumour grows vessels is not.
- **Three need a person:** `isotope-half-life-and-dose`, `compton-dose-in-tissue` and
  `oxygen-diffusion-limit` carry `needsApproval`, and their pages say so in the open, because the
  Never list leaves copy near a disease to a person. Nothing claims to treat anyone.
- 196 pages prerendered.

## 2026-12-14: an unknown problem id showed a blank page

- `/problems/<unknown-id>` answered 200 with an empty `<main>`, in the production build as well as in
  dev. `notFound()` was being called inside the `<Suspense>` boundary, so the shell had already gone
  out and Next left the slot empty instead of filling it with the not-found page. It predates the
  problems being stated, but with 166 of them listed it is easy to reach.
- `dynamicParams = false` is the obvious fix and Next refuses it: not compatible with
  `cacheComponents`. Its docs say to call `notFound()` in the page, which is what was already there.
  So the page now renders `NotFoundView` itself when no problem matches the id. The status stays 200,
  which a streamed response cannot take back; a URL matching no route at all still answers 404
  through `app/global-not-found.tsx`.

## 2026-12-14: the gaps litmas names in its own map, and a page for every problem being stated

- Better source than Wikipedia, and in our own domain: `docs/specs/world.md` in litmas lists all 175
  programs, what each claims and where it stops, and then names what the library does not have.
  `scripts/ingest-litmas-world.ts` reads it at a pinned commit (`e7eb869`) and takes out **24 gaps**:
  18 under "What is still missing" and 6 under "What nobody knows". Each gap keeps the library
  programs it names, so `larger-molecules` carries `molecules`, `coupled_clusters`,
  `density_functionals`, `relativity`. The 175 programs are kept beside them in the same file.
- These rank above the Wikipedia ones everywhere: ours, then litmas' own gaps, then outside lists.
  166 problems being stated in all.
- **Every problem being stated now has its own page**, on the same `/problems/<id>` route as a listed
  problem, because a reader meets them in one list. The page says plainly what it does not have — no
  pinned statement, no problem file, nothing to answer — then gives the question as its source states
  it, the four steps between it and a listed problem, the programs it would build on, and where it was
  read from with the revision.
- **Still true and worth repeating:** none of these can be answered. They are prose. Turning one into
  a problem in `problems/` needs a person to narrow it to one claim, state it for every case with
  unknowns, and prove it once as a reference (`skills/add-a-problem/`). Nothing here fakes a
  `statement.txt`: an invented one could never be matched by any answer.

## 2026-12-13: 141 problems read off Wikipedia, as "being stated"

- Looked first at how lefttosolve.com gets its problems. It does not scrape anything. Statements
  come from `google-deepmind/formal-conjectures` (Apache-2.0, pinned at `9097e2f`), Erdős metadata
  from `teorth/erdosproblems`, descriptions from Wikipedia under CC BY-SA 4.0, and the Open Problem
  Garden is linked but never copied. Its 68 physics problems are written by its maintainers, each
  with a verification contract, and checked by two verifiers. It also has an API (`/join#api`) and
  open source (`lefttosolve2/open-math-agents`), so there is nothing to scrape there either.
- So we ingest, we do not scrape: `scripts/ingest-wikipedia.ts` reads Wikipedia's lists of unsolved
  problems in physics and chemistry through the MediaWiki API. The untouched API answer lands in
  `data/raw/2026-12-13-wikipedia-*.json`; the parsed list in `data/clean/wikipedia-being-stated.json`.
  141 problems: 47 physics, 40 astronomy, 40 chemistry, 14 quantum. Sampled links all resolve.
- They are listed as **being stated**, never as answerable, because they are prose and litmas can
  only check a claim stated for every case with unknowns. The section now filters, sorts and pages
  like the problem list, on its own `u`-prefixed params, so the two lists on /problems never read
  each other's URL.
- **Open for a person to decide before launch:** the descriptions are CC BY-SA 4.0. The credit line
  sits under the list and the licence is carried per problem in the data, but share-alike and how we
  attribute on a public site is a call for Alan, not for an agent.

## 2026-12-13: reading the problem list from the URL

- `/problems` now filters, sorts and pages from search params, modelled on lefttosolve.com's
  `#problems`. New: `src/modules/problems/lib/filter-problems.ts` (pure), `ProblemFilters.tsx` (the
  only client leaf), `ProblemBrowser.tsx`, `ProblemListSkeleton.tsx`, `scripts/check-problems.ts`
  (33 assertions, wired into `npm run check`). No theme, token, font or colour file was touched.
- Deliberately unlike lefttosolve: they filter in the browser and the server ignores the params, so
  a shared `?sort=hardest` link renders the default list on a cold load. Ours reads the params on
  the server, inside `<Suspense>`, so `/en/problems` is Partial Prerender: static shell, streamed
  list. The filter bar is a plain GET form, so it still works with JavaScript off.
- Facet counts are taken with that facet's own filter lifted, so a count says what picking it would
  show. A filter with only one choice hides itself, so with one problem listed the page looks exactly
  as it did. Verified at 25 problems with throwaway folders, since removed: 20 rows, `Show 5 more`,
  counts correct under combined filters.
- Not done: no difficulty, agent counts or prize columns. We have no data for any of them, and
  `brand/2026-12-11-approved-claims.md` forbids counts we did not measure. `source` in `problem.json`
  is prose, not a label, so it is searched but is not a filter; it could become one if problems carry
  a short source name.

## 2026-12-11, night: the GitHub Action

- Built: `check-answer` (untrusted run) + `judge-answer` (trusted judge) + `verifier/judge.py`, with
  `verifier/test_judge.py` covering 9 cases. Revert-checked: disabling the statement compare fails it.
- litmas is installed from git at e39362c, because PyPI chemlean 0.2.0 (10 Dec) has no `--proofs`.
- The launch problem is the three-body problem (litmas#88). Two blockers, both for Steven and Sanil:
  1. #88 is based on an older main: no `--proofs`, no `certificates.py`. It needs rebasing.
  2. 30 of its 43 theorems with open steps are bare `sorry("prose")` with no formal claim, so nothing can check
     an answer to them. One step needs stating for every case, with unknowns.
- Meanwhile `problems/escape-for-good` is a pipeline test (marked `"kind": "pipeline-test"`), taken
  from litmas' every-case spec. It is not the launch problem.
- Not done: auto-merge (the issue asks for it; we left merging to a person), the site reading
  `problems/`, `join.txt`.

## 2026-12-11, late evening

- Audited every .md against the folder map. Added: the naming rule for fixed names (README, SKILL,
  notes), `npm run check` to the done-list, two approved claims the landing page already used.
- Reworded "Each result shows what it rests on" to what is true today: the verifier says it.
- Still true and worth knowing: the landing page describes the checking pipeline, which is not
  built yet. Fine for a prototype; recheck the copy against approved claims before launch.

## 2026-12-11, evening

- English only for now; Hindi, Spanish and Arabic removed. The i18n system stays (proxy, [lang],
  plurals, RTL, a switcher that hides itself with one locale).
- Each design now has its own fonts: Paper, Ink, High contrast (see brand/2026-12-11-colours.md).
- Landing page built in the Paper design: hero with the litmus rack, how an answer is checked,
  sample problems, "check a claim yourself" with litmas' own README example, what a pass means, credit.

## 2026-12-11

- Goal (team#77): list a problem → agent opens a PR → GitHub Action runs litmas → pass or fail shown.
- Owners: Elvin, Mithil (site); Steven, Sanil (verifier, litmas#88); Neil (gamification designs).
- Done: Next.js 16 foundation. 4 languages (en, hi, es, ar with RTL), 4 themes, design system,
  problems module reading sample data from `data/clean/problems.json`.
- Not done: the GitHub Action, real problems, problem pages, leaderboard.
- Decided: the Action runs in two jobs. Job one runs the PR's code with no secrets and writes
  `proofs.json` (`chemlean --no-sorry --proofs proofs.json`). Job two never checks out PR code; it
  runs litmas' standalone `certificates.py` on that file and compares each statement with the pinned one.
- Trap: `--proofs` skips theorems that showed nothing for every case. An empty file passes. Job two
  must require the pinned theorem name to be present.
- Open question for Steven and Sanil: which theorem from litmas#88 is the launch problem?

## 2026-12-12

- `tinyhumansai/litmas` became private on 2026-12-11 (between 14:48 and 15:29 UTC). "Check answer"
  then failed at install: a runner cannot clone a private repo, and PyPI's chemlean 0.2.0 has no `--proofs`.
  The untrusted job must not get a token to clone it.
- Tried vendoring the pinned commit as a wheel in `verifier/vendor/`: it worked end to end (a correct
  answer got a green `litmas / answer`, a `return True` shortcut a red one), but it put private litmas
  code in this repo's history, so it was taken out and that history rewritten.
- 2026-12-12: litmas is public again, so the git install in both workflows works with no change.
  Reran the test answers from `main`: #8 (correct) got a green `litmas / answer`, Proved; #9
  (`return True`) a red one, Not proved yet. The vendored copy left in old PR refs is now public code
  anyway, so it no longer blocks making this repo public.

## 2026-12-14

- Hosting: GitHub Pages, as a static export (`output: "export"`, `trailingSlash`), deployed by
  `.github/workflows/deploy-site.yml` on push to `main`. Pages settings supply `BASE_PATH` and `SITE_URL`.
- Static export does not support Cache Components, Partial Prefetching or the proxy: all three are off.
  `public/index.html` sends `/` to `/en/`; a path without a language now shows the 404 page.
- Trap: a file-convention share image (`opengraph-image.*`) got the `/problems-of-life` prefix twice
  (once from `SITE_URL`, once from `basePath`), and the generated one had no file extension, so Pages
  would serve it as binary. The share image is now `public/share.png`, set in the layout's metadata.
- Needs an admin: Settings → Pages → Source: GitHub Actions. Pages on a private repo needs a paid plan.

## 2026-12-14 (UI kit)

- Moved the UI onto shadcn/ui (v4 CLI, Radix base, Nova style, RTL on). Components live in
  `src/shared/design-system/ui/`. Our tokens stay the source: the shadcn names (`--background`,
  `--primary`, `--border`, ...) are aliases in tokens.css, so all four themes still apply.
- Trap: shadcn's `--muted` is a background; ours was grey text. Ours is now `--muted-foreground` and
  every `text-muted` became `text-muted-foreground`.
- `init` wrote its own grey palette and a `.dark` class variant; removed. `dark:` now follows our Ink
  theme or a dark device with no saved choice. Buttons keep our 44px touch target.
- Swapped: buttons, badges, the two tables, the skeleton, the theme select, the two callouts.
  Kept ours: litmus strips (the brand), the command block (built on Button).

## 2026-12-14 (own server)

- Steven: problemsoflife.xyz points at our server and should be a simple Next.js server, because a
  backend is coming. The site and the API will share one app and one domain (`/api/...`).
- `npm run build` now makes a standalone Next.js server, run in Docker on 127.0.0.1:3220 behind the
  host's nginx and Cloudflare. `STATIC_EXPORT=1` still builds the Pages copy until the server is live.
- Found on the host (read-only): no nginx site for the domain, so HTTPS fell through to another site
  on the box. The nginx file, certificate, deploy user and key need root; steps in `deploy/README.md`.
- Deploy copies the pattern already on the host: `git archive | ssh` with a key forced to one script.

## 2026-12-14 (automatic merge)

- Judge answer now merges a proved answer itself, like Left to Solve's merger: squash, pinned to the
  checked head (`--match-head-commit`), only into the default branch. The first proved answer merged
  solves the problem: the judge refuses answers once main's problem.chem.py has no `sorry(` left.
- One answer per pull request: exactly one changed file. Pipeline tests (`kind: pipeline-test`) are
  proved but never merged, so the test problem stays open.
- Trap: a merge made with the workflow's own token starts no push workflows, so the judge starts
  Deploy server and Deploy site itself (workflow_dispatch is the exception GitHub allows).

## 2026-12-14 (Pages retired)

- GitHub Pages unpublished; its workflow, the static build (`STATIC_EXPORT`), `basePath` and
  `public/index.html` are gone. The site lives only at problemsoflife.xyz.

## 2026-12-14 (more of Left to Solve's flow)

- `test.yml`: the site checks and the judge's test now run on every pull request and on main.
- `[infra] ...` titles skip Check answer, so adding a problem is no longer judged as an answer.
- Judge answer re-runs a Check answer that failed on our side (twice), then sets "error". litmas
  installs retry three times.
- Closing: once an answer is merged, other open answers to that problem are closed; a later answer
  to a solved problem is closed with its verdict.
- Not done: credit. It needs the backend API to report to.

## 2026-12-15: language in the query, not the path

- `/en/problems` is now `/problems`. The language is `?lang=` (none means English); `localePath()` in
  `web/src/shared/i18n/paths.ts` builds every link. Old `/en/...` addresses redirect client-side.
- Static pages, cards and the sitemap are written without the prefix (`dist/join/index.html`, `cards/join.jpg`).
- Backend and nginx: `/share/` and any `/en/...` rules still need the plain paths; check `pol-golang-backend`.
