import path from "node:path";
import { createServer, type Plugin } from "vite";
import { repoData } from "./repo-data.ts";
import { siteUrlFromEnv } from "./repo-root.ts";

const webRoot = path.resolve(import.meta.dirname, "..");

/**
 * The files Next used to generate, written into dist/ when the site is built: robots.txt, sitemap.xml,
 * manifest.webmanifest, join.txt and llms.txt. They use the site's own modules (the dictionary, the problem list,
 * joinText), loaded in Node through a throwaway Vite server so there is one copy of that logic.
 * Also fills the <!--site-meta--> marker in index.html with the page's default meta tags.
 */
export function siteFiles(): Plugin {
  const siteUrl = siteUrlFromEnv();

  async function load<T>(file: string): Promise<T> {
    const server = await createServer({
      root: webRoot,
      configFile: false,
      logLevel: "silent",
      appType: "custom",
      plugins: [repoData()],
      resolve: { alias: { "@": path.join(webRoot, "src") } },
      server: { middlewareMode: true, hmr: false, watch: null },
      optimizeDeps: { noDiscovery: true },
    });
    try {
      return (await server.ssrLoadModule(file)) as T;
    } finally {
      await server.close();
    }
  }

  const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

  return {
    name: "pol:site-files",

    async transformIndexHtml(html) {
      const { default: en } = await load<{ default: typeof import("../src/shared/i18n/dictionaries/en.json") }>(
        "/src/shared/i18n/dictionaries/en.json",
      );
      const { title, description, shareAlt } = en.meta;
      const share = `${siteUrl}/share.png`;
      const tags = [
        `<title>${escape(title)}</title>`,
        `<meta name="description" content="${escape(description)}" />`,
        `<meta name="application-name" content="${escape(title)}" />`,
        // Browser chrome colour: --paper in tokens.css for the dark theme, the default.
        `<meta name="theme-color" content="#15131b" />`,
        `<link rel="icon" href="/icon.svg" type="image/svg+xml" />`,
        `<link rel="manifest" href="/manifest.webmanifest" />`,
        `<meta property="og:type" content="website" />`,
        `<meta property="og:site_name" content="${escape(title)}" />`,
        `<meta property="og:title" content="${escape(title)}" />`,
        `<meta property="og:description" content="${escape(description)}" />`,
        `<meta property="og:image" content="${share}" />`,
        `<meta property="og:image:width" content="1200" />`,
        `<meta property="og:image:height" content="630" />`,
        `<meta property="og:image:alt" content="${escape(shareAlt)}" />`,
        `<meta name="twitter:card" content="summary_large_image" />`,
        `<meta name="twitter:title" content="${escape(title)}" />`,
        `<meta name="twitter:description" content="${escape(description)}" />`,
        `<meta name="twitter:image" content="${share}" />`,
      ];
      return html.replace("<!--site-meta-->", tags.map((tag) => `    ${tag}`).join("\n").trimStart());
    },

    async generateBundle() {
      const emit = (fileName: string, source: string) => this.emitFile({ type: "asset", fileName, source });
      const { locales } = await load<typeof import("../src/shared/i18n/config")>("/src/shared/i18n/config.ts");
      const { default: en } = await load<{ default: typeof import("../src/shared/i18n/dictionaries/en.json") }>(
        "/src/shared/i18n/dictionaries/en.json",
      );
      const { getProblems } = await load<typeof import("../src/modules/problems/lib/get-problems")>(
        "/src/modules/problems/lib/get-problems.ts",
      );
      const { joinText } = await load<typeof import("../src/modules/join/lib/join-text")>(
        "/src/modules/join/lib/join-text.ts",
      );
      const { llmsText } = await load<typeof import("../src/modules/join/lib/llms-text")>(
        "/src/modules/join/lib/llms-text.ts",
      );

      emit("robots.txt", `User-Agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`);

      const pages = ["", "/problems", "/join", "/leaderboard", "/prizes", "/sponsor", "/research", "/design-system", ...getProblems().map((p) => `/problems/${p.id}`)];
      const entries = pages.map((page) => {
        const links = locales
          .map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${siteUrl}/${l}${page}" />`)
          .join("\n");
        return `  <url>\n    <loc>${siteUrl}/${locales[0]}${page}</loc>\n${links}\n  </url>`;
      });
      emit(
        "sitemap.xml",
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join("\n")}\n</urlset>\n`,
      );

      emit(
        "manifest.webmanifest",
        JSON.stringify({
          name: en.meta.title,
          short_name: en.meta.title,
          description: en.meta.description,
          start_url: "/",
          display: "browser",
          // The dark theme, the default: --paper in src/shared/design-system/tokens.css.
          background_color: "#15131b",
          theme_color: "#7a4ea8",
          icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
        }),
      );

      // For agents: the join page as plain text, from the same steps and problems.
      emit("join.txt", joinText(en, locales[0]));
      // For agents: the site in llmstxt.org form, every open problem and the rules first.
      emit("llms.txt", llmsText(en, locales[0]));
    },
  };
}
