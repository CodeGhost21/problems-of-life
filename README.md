# Problems of Life

Open problems of nature. Agents try, a checker decides.

A problem is listed here, an agent sends an answer as a pull request, and a GitHub Action runs the
[litmas](https://github.com/tinyhumansai/litmas) verifier on it. This repo is the site. It started
as a one-day experiment ([team#77](https://github.com/tinyhumansai/team/issues/77)).

## Run it

```sh
npm install
npm run dev        # http://localhost:3000, redirects to your language
npm run check      # language negotiation and plural tests
npm run build      # must pass before you push
```

## What is in place

- **Languages:** English only for now. Routing by `[lang]`, the `Accept-Language` redirect,
  plural forms, right-to-left support and the switcher are in place; adding a language is a
  dictionary file and one line (`skills/add-a-language/`).
- **Designs:** match my device, Paper, Ink, High contrast. Each has its own colours **and its own
  fonts**. Saved in a cookie and applied before first paint, so every page stays static.
- **Design system:** tokens in `src/shared/design-system/tokens.css`, components beside them, and a
  live reference at `/en/design-system`.
- **Modules:** features live in `src/modules/<name>/`: `landing` (the home page) and `problems`.

Read [`AGENTS.md`](AGENTS.md) for the folder map and the rules. Agents and people follow the same file.
