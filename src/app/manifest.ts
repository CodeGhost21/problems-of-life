import type { MetadataRoute } from "next";
import en from "@/shared/i18n/dictionaries/en.json";
import { basePath } from "@/shared/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: en.meta.title,
    short_name: en.meta.title,
    description: en.meta.description,
    start_url: `${basePath}/`,
    display: "browser",
    // Paper design, from src/shared/design-system/tokens.css (:root --paper and --litmus).
    background_color: "#ffffff",
    theme_color: "#7a4ea8",
    icons: [{ src: `${basePath}/icon.svg`, sizes: "any", type: "image/svg+xml" }],
  };
}

// Built once at build time: the site is a static export.
export const dynamic = "force-static";
