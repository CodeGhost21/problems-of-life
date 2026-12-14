import type { Metadata, ResolvingMetadata } from "next";

/** Where the site lives. Set SITE_URL when deploying; links in shares, robots and the sitemap use it. */
export const siteUrl = process.env.SITE_URL ?? "http://localhost:3000";

/** The site's own repository, where problems live and answers are sent. */
export const repoUrl = "https://github.com/tinyhumansai/problems-of-life";

/** The verifier. */
export const totumUrl = "https://github.com/tinyhumansai/totum";

/** The TinyHumans Discord. The address redirects to the community's current invite. */
export const discordUrl = "https://discord.tinyhumans.ai/";

/** The site's pages, in the order the header, the home page and llms.txt list them. */
export const sitePages = ["problems", "join", "leaderboard", "prizes", "research"] as const;
export type SitePage = (typeof sitePages)[number];

/** A page's own title, description and URL, keeping the layout's Open Graph fields (site name, share image). */
export async function pageMetadata(
  parent: ResolvingMetadata,
  { title, description, path }: { title: string; description: string; path: string },
): Promise<Metadata> {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { ...(await parent).openGraph, title, description, url: path },
    twitter: { ...(await parent).twitter, title, description },
  };
}
