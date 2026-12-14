// The repo's content, read in Node at build time by web/vite/repo-data.ts. Shapes are checked where used.
declare module "virtual:repo-data" {
  export const problems: { id: string; meta: Record<string, unknown>; program: string; statement: string; plan: string | null }[];
  export const intake: unknown;
  export const gaps: { attribution: string; problems: unknown[] };
  export const human: { problems: unknown[] };
  export const ingested: { attribution: string; license: string; fetched: string; problems: unknown[] };
  export const upcoming: { problems: unknown[] };
  export const grand: { bounties: unknown[] };
  /** The TOTUM pin from .github/workflows/check-answer.yml, e.g. "git+https://...@sha". */
  export const totumSpec: string;
}

/** The site's public URL, from SITE_URL at build time (default https://problemsoflife.xyz). */
declare const __SITE_URL__: string;

/** Where the public API is read, from API_URL at build time ("" means the site's own origin). */
declare const __API_URL__: string;
