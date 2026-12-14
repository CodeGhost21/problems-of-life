import type { NextConfig } from "next";

// Two builds from one codebase:
// - default: a Next.js server (`next start`), run in Docker on Cuttlefish at problemsoflife.xyz.
// - STATIC_EXPORT=1: plain files for GitHub Pages (deploy-site.yml), kept until the server is live.
//   ponytail: delete this branch, deploy-site.yml and basePath once Pages is retired.
const staticExport = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  ...(staticExport
    ? {
        output: "export",
        // Pages serves a folder's index.html; with this, /en/problems/ resolves without a server.
        trailingSlash: true,
        // A project site lives under /<repo>; deploy-site.yml sets this from the Pages settings.
        basePath: process.env.BASE_PATH || undefined,
        images: { unoptimized: true },
      }
    : {
        // A self-contained server in .next/standalone, so the Docker image needs no node_modules.
        output: "standalone",
        // public/index.html does this job on Pages.
        redirects: async () => [{ source: "/", destination: "/en", permanent: false }],
      }),
  // Unknown URLs get app/global-not-found.tsx: the root layout sits under [lang], so no layout fits them.
  experimental: { globalNotFound: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
