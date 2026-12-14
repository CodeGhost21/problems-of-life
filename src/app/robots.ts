import type { MetadataRoute } from "next";
import { siteUrl } from "@/shared/site";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${siteUrl}/sitemap.xml` };
}

// Built once at build time: the site is a static export.
export const dynamic = "force-static";
