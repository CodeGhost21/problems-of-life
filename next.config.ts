import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The site is plain files on GitHub Pages: every page is built ahead of time (`npm run build` → out/).
  // Static export does not support Cache Components, Partial Prefetching or the proxy, so they are off.
  output: "export",
  // Pages serves a folder's index.html; with this, /en/problems/ resolves without a server.
  trailingSlash: true,
  // A project site lives under /<repo>; the deploy workflow sets this from the Pages settings. Empty locally.
  basePath: process.env.BASE_PATH || undefined,
  images: { unoptimized: true },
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
