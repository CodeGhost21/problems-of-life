import { useEffect } from "react";
import { siteUrl } from "@/shared/site";

interface PageMeta {
  /** The page's own title; the site name follows it. Left out on the home page. */
  title: string;
  description: string;
  /** The page's path, e.g. /en/join. */
  path: string;
  /** The site name, appended to the title. */
  siteName: string;
  /** Keep the page out of search results (login, dashboard). */
  noindex?: boolean;
}

const set = (selector: string, make: () => HTMLElement, attribute: string, value: string) => {
  const element = document.head.querySelector<HTMLElement>(selector) ?? document.head.appendChild(make());
  element.setAttribute(attribute, value);
};

const meta = (key: "name" | "property", name: string) => () => {
  const element = document.createElement("meta");
  element.setAttribute(key, name);
  return element;
};

/** Sets the document title and the description, canonical and share tags for the current page. */
export function usePageMeta({ title, description, path, siteName, noindex = false }: PageMeta): void {
  useEffect(() => {
    const full = title === siteName ? title : `${title} | ${siteName}`;
    const url = `${siteUrl}${path}`;
    document.title = full;
    set('meta[name="description"]', meta("name", "description"), "content", description);
    set('meta[property="og:title"]', meta("property", "og:title"), "content", full);
    set('meta[property="og:description"]', meta("property", "og:description"), "content", description);
    set('meta[property="og:url"]', meta("property", "og:url"), "content", url);
    set('meta[name="twitter:title"]', meta("name", "twitter:title"), "content", full);
    set('meta[name="twitter:description"]', meta("name", "twitter:description"), "content", description);
    set(
      'link[rel="canonical"]',
      () => Object.assign(document.createElement("link"), { rel: "canonical" }),
      "href",
      url,
    );
    const robots = document.head.querySelector('meta[name="robots"]');
    if (noindex) set('meta[name="robots"]', meta("name", "robots"), "content", "noindex");
    else robots?.remove();
  }, [title, description, path, siteName, noindex]);
}
