import type { Plugin } from "vite";
import { apiUrlFromEnv, siteUrlFromEnv } from "./env.ts";

/**
 * Defines __SITE_URL__ (from SITE_URL) and __API_URL__ (from API_URL) for the app. The build reads nothing
 * else from the repo: the problems, the data/clean files and the totum release come from the API at
 * runtime (GET /api/catalog, web/src/modules/problems/lib/catalog-api.ts).
 *
 * When the API is on another host (api.problemsoflife.xyz in production), every page also asks the
 * browser to open that connection at once (preconnect), while the app's script still downloads: the
 * first API call then skips its DNS and TLS round trips (about half a second, measured 2026-12-15).
 * `crossorigin` because the API's reads (the GraphQL queries, getPublic) are CORS requests without cookies.
 */
export function defines(): Plugin {
  const api = apiUrlFromEnv();
  return {
    name: "pol:defines",
    config: () => ({ define: { __SITE_URL__: JSON.stringify(siteUrlFromEnv()), __API_URL__: JSON.stringify(api) } }),
    transformIndexHtml: () => (api ? [{ tag: "link", attrs: { rel: "preconnect", href: api, crossorigin: "" }, injectTo: "head-prepend" }] : []),
  };
}
