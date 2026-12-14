/** One thing search can find: a page or a problem. */
export interface SearchEntry {
  title: string;
  /** Where it lives, shown under the title: "Page", "Problem · Physics". */
  place: string;
  href: string;
  /** Ranks equal matches: pages 4, listed problems and grand bounties 3, worth solving 2, being stated 1. */
  weight: number;
}
