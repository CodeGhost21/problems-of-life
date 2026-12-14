import path from "node:path";

/**
 * The repository root: the folder that holds problems/, verifier/, data/ and .github/. The site lives in
 * web/ (npm runs from there), so the root is one level up. POL_REPO_ROOT points a build or a test at
 * another tree. Build-time Node code only: nothing in src/ may import this.
 */
export const repoRoot = () => process.env.POL_REPO_ROOT ?? path.resolve(import.meta.dirname, "../..");

/** Where the site is served. Links in shares, robots.txt, the sitemap and join.txt use it. */
export const siteUrlFromEnv = () => (process.env.SITE_URL ?? "https://problemsoflife.xyz").replace(/\/+$/, "");

/** Where the browser reads the public API (API_URL, e.g. https://api.problemsoflife.xyz). Empty: the site's own origin. */
export const apiUrlFromEnv = () => (process.env.API_URL ?? "").trim().replace(/\/+$/, "");
