import type { Metadata, ResolvingMetadata } from "next";

/** Where the site lives. Set SITE_URL when deploying; links in shares, robots and the sitemap use it. */
export const siteUrl = process.env.SITE_URL ?? "http://localhost:3000";

/** The path the site is served under (/problems-of-life on GitHub Pages), for links Next.js does not prefix itself. */
export const basePath = process.env.BASE_PATH ?? "";

/** The site's own repository, where problems live and answers are sent. */
export const repoUrl = "https://github.com/tinyhumansai/problems-of-life";

/** The verifier. */
export const litmasUrl = "https://github.com/tinyhumansai/litmas";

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
