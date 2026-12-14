import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A self-contained server in .next/standalone, run in Docker on the server (Dockerfile, deploy/).
  output: "standalone",
  // `next dev` only: let a Tailscale machine name (tailscale serve) load hot reload and dev assets.
  allowedDevOrigins: ["**.ts.net"],
  redirects: async () => [{ source: "/", destination: "/en", permanent: false }],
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
