import type { MetadataRoute } from "next";
import { getProblems } from "@/modules/problems";
import { locales } from "@/shared/i18n/config";
import { siteUrl } from "@/shared/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/problems", "/join", "/leaderboard", "/design-system", ...getProblems().map((p) => `/problems/${p.id}`)];
  return pages.map((page) => ({
    url: `${siteUrl}/${locales[0]}${page}`,
    alternates: { languages: Object.fromEntries(locales.map((l) => [l, `${siteUrl}/${l}${page}`])) },
  }));
}

// Built once at build time: the site is a static export.
export const dynamic = "force-static";
