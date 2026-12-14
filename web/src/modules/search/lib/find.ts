import type { SearchEntry } from "../types";

/** The most results shown at once. */
export const most = 30;

/**
 * Entries that hold every word of the query in their title or place, closest titles first.
 * An empty query lists the pages. The same rule as the totum site's search.
 */
export function find(entries: SearchEntry[], query: string): SearchEntry[] {
  const words = query.toLowerCase().replaceAll("_", " ").split(/\s+/).filter(Boolean);
  if (!words.length) return entries.filter((entry) => entry.weight === 4);
  const scored = entries.flatMap((entry) => {
    const title = entry.title.toLowerCase().replaceAll("_", " ");
    const text = `${title} ${entry.place.toLowerCase()}`;
    if (!words.every((word) => text.includes(word))) return [];
    const start = title.startsWith(words.join(" ")) ? 6 : 0;
    const inTitle = words.every((word) => title.includes(word)) ? 4 : 0;
    return [{ entry, score: entry.weight + start + inTitle - title.length / 100 }];
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, most)
    .map(({ entry }) => entry);
}
