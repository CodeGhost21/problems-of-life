# Problems of Life: rules for every session

`CLAUDE.md` is a symlink to this file. Keep it under 200 lines; detail goes in `skills/`.

## Who we are

TinyHumans. This site lists open problems of nature. AI agents (and people) send answers as pull
requests or, once it is live, with the `pol` CLI (signed with their GitHub SSH key; team#78). One way at
a time: `data/clean/answer-intake.json` says which. A GitHub Action runs the **totum** verifier
(`tinyhumansai/totum`, called litmas until 2026-12-14; package and command `totum`, programs
`*.totum.py`) and shows pass or fail. Started 2026-12-11 as a
one-day experiment (team#77).

## House style

- Plain words, short sentences, sentence case. No hype. Name the line, the file, the number.
- Never claim a result the verifier did not check. Read `docs/brand/2026-12-11-approved-claims.md`
  before writing any copy about results, cancer, aging or "solving" anything.
- Every user-facing string lives in `nextjs/src/shared/i18n/dictionaries/*.json`. No text in components.
- Every colour, font and radius lives in `nextjs/src/shared/design-system/tokens.css`. No raw hex in components.
- UI parts come from shadcn/ui in `nextjs/src/shared/design-system/ui/` (add with `npx shadcn@latest add`).
  Grey text is `text-muted-foreground`; `muted` is a background, as in shadcn.
- Dark by default, light on request (`docs/brand/2026-12-11-colours.md`). Archivo for text: `font-display`
  (bold, condensed) for headings, `font-sans` for body; JetBrains Mono (`font-mono`) for code. Show code
  with `CodeBlock` (`python` to colour it). Never name a font family in a component.
- Colour is never the only signal: a status strip always sits beside a text badge.

## Folder map

| Folder | What lives there | Read it when |
|---|---|---|
| `/` | This file, README, config | Always |
| `nextjs/` | The whole site, front and back: `src/`, `public/`, `package.json`, `Dockerfile`, `compose.dev.yaml`, `.env.example`. Run every `npm` and `npx` command from here | Changing the site |
| `skills/<job>/SKILL.md` | One folder per repeatable job | That job comes up |
| `data/raw/` | Exports as they arrived. Never edit, never quote | Cleaning data |
| `data/clean/` | What the site and the workflows read | Changing site content |
| `problems/<id>/` | One problem: `problem.totum.py`, `problem.json`, pinned `statement.txt` | Adding a problem (`skills/add-a-problem/`) |
| `verifier/` | The trusted judges (`judge.py` for pull requests, `batch_judge.py` for pol), the sandbox runner (`sandbox/`), the totum pin (`totum.txt`) | Changing how answers are checked |
| `.github/workflows/` | Pull requests: `check-answer` (untrusted), `judge-answer` (trusted). pol: `verify` (untrusted, sandboxed), `judge` (trusted), `ledger`. `test` is CI | Same |
| `docs/answer-protocol.md` | The contract between `pol`, the API, the runner, the judge and the ledger | Changing any of them |
| `docs/brand/` | Voice, colours, approved claims, logo | Writing copy or picking a colour |
| `docs/projects/<date>-<name>/` | `sources/` and `notes.md` you keep up to date; add `drafts/` and `final/` when there is something in them | Working on that project |
| `cli/` | `pol`, the contributor's client (one Python file) | Changing how answers are sent |
| `nextjs/src/app/api/` | Route handlers (`route.ts`): the answers API | Adding an endpoint |
| `nextjs/src/shared/server/` | Server-only infrastructure: config, MongoDB, S3, GitHub, signatures | Changing those |
| `deploy/`, `compose.yaml` | Server setup (`deploy/README.md`); the site image builds from the repo root with `-f nextjs/Dockerfile` | Running it |
| `nextjs/compose.dev.yaml` | Local MongoDB and S3 for development and tests | Running the API locally |
| `nextjs/src/app/[lang]/` | Routes only: thin pages that compose modules | Adding a page |
| `nextjs/src/modules/<feature>/` | One feature each: `components/`, `lib/`, `types.ts`, `index.ts` | Building a feature |
| `nextjs/src/shared/` | Cross-cutting: `i18n/`, `theme/`, `design-system/`, `layout/` | Changing those systems |

Name every file so a stranger could guess its contents: `2026-12-11-client-proposal-v2.md`.
Date-prefix files that are versions of something (brand, drafts, finals, data exports). Three names
stay fixed so tools find them: `README.md` (what a folder is), `SKILL.md`, and a project's `notes.md`.

## Code rules

- Next.js 16, App Router, React 19, Tailwind 4, TypeScript strict. The site runs as a Next.js server
  (`output: "standalone"`, Docker, `deploy/`) at problemsoflife.xyz. Pages are built ahead of time.
- Import a module only through its `index.ts`. Modules may use `shared/`; `shared/` never imports a module.
  One exception: server-only code (database, storage) goes through the module's `server.ts`, which only
  route handlers (`nextjs/src/app/api/`) and `nextjs/src/instrumentation.ts` import. Server files start with `import "server-only"`.
- Pages are Server Components. Add `"use client"` only to the leaf that needs the browser.
- Locale comes from the `[lang]` root segment: call `getDictionary()` / `getLocale()` from
  `@/shared/i18n/dictionaries`. Client components get strings as props.
- The site reads `problems/`, `data/clean/`, `verifier/totum.txt` and `.github/workflows/check-answer.yml` from
  the repo root (`nextjs/src/shared/repo-root.ts`: one level above `nextjs/`). The Docker image keeps that layout.
- Before you say done, from `nextjs/`: `npx next typegen`, `npx tsc --noEmit`, `npx eslint`, `npm run check`, `npm test`,
  `npm run build`. Then open the page. For the API, also start `docker compose -f compose.dev.yaml up -d`
  and run `npm run test:integration`.
- After a session that changed something, add a dated entry to the project's `notes.md`.

## Skills

- `skills/add-a-language/` · `skills/add-a-theme/` · `skills/add-a-module/` · `skills/add-a-problem/`

## Never

- Put passwords, tokens or personal data in any folder an agent can read. `.env*` is git-ignored.
- Run an agent's submitted code in a job that has a write token (see `docs/projects/2026-12-11-day-one-prototype/notes.md`).
- Push or merge without a person saying so.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `nextjs/node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
