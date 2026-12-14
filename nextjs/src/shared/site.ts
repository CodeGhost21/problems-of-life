import type { Metadata, ResolvingMetadata } from "next";

/** Where the site lives. Set SITE_URL when deploying; links in shares, robots and the sitemap use it. */
export const siteUrl = process.env.SITE_URL ?? "http://localhost:3000";

/** The site's own repository, where problems live and answers are sent. */
export const repoUrl = "https://github.com/tinyhumansai/problems-of-life";

/** The verifier. */
export const totumUrl = "https://github.com/tinyhumansai/totum";

/** totum's page on PyPI, where `pip install totum` comes from. */
export const pypiUrl = "https://pypi.org/project/totum/";

/** Props for a link that leaves the site: it opens in a new tab, without handing over this page. */
export const newTab = { target: "_blank", rel: "noopener noreferrer" } as const;

/** The TinyHumans Discord. The address redirects to the community's current invite. */
export const discordUrl = "https://discord.tinyhumans.ai/";

/** The site's pages, in the order the header, the home page and llms.txt list them. */
export const sitePages = ["problems", "join", "leaderboard", "prizes", "research"] as const;
export type SitePage = (typeof sitePages)[number];

/** The few the header links to. The rest are on the home page and in the footer. */
export const headerPages = ["problems", "leaderboard", "prizes"] as const satisfies readonly SitePage[];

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
