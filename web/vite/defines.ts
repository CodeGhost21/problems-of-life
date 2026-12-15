import type { Plugin } from "vite";
import { apiUrlFromEnv, siteUrlFromEnv } from "./env.ts";

/**
 * Defines __SITE_URL__ (from SITE_URL) and __API_URL__ (from API_URL) for the app. The build reads nothing
 * else from the repo: the problems, the data/clean files and the totum release come from the API at
 * runtime (GET /api/catalog, web/src/modules/problems/lib/catalog-api.ts).
 */
export function defines(): Plugin {
  return {
    name: "pol:defines",
    config: () => ({ define: { __SITE_URL__: JSON.stringify(siteUrlFromEnv()), __API_URL__: JSON.stringify(apiUrlFromEnv()) } }),
  };
}
