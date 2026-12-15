/** Where the site is served. Links in shares, robots.txt and the sitemap use it. */
export const siteUrlFromEnv = () => (process.env.SITE_URL ?? "https://problemsoflife.xyz").replace(/\/+$/, "");

/** Where the browser reads the public API (API_URL, e.g. https://api.problemsoflife.xyz). Empty: the site's own origin. */
export const apiUrlFromEnv = () => (process.env.API_URL ?? "").trim().replace(/\/+$/, "");
