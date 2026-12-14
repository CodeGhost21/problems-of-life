/**
 * The address if it is https, else null. Every address the API hands the browser goes through this
 * (a checkout to open, a sponsor's link or logo), so a bad or tampered reply cannot run script
 * (javascript:) or leave over plain http.
 */
export function httpsUrl(url: unknown): string | null {
  if (typeof url !== "string") return null;
  try {
    return new URL(url).protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}
