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
