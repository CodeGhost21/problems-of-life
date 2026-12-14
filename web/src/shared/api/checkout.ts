/**
 * Where a checkout reply may send the browser: an https address and nothing else, so a bad or
 * tampered reply cannot run script (javascript:) or leave over plain http.
 */
export function checkoutTarget(url: unknown): string | null {
  if (typeof url !== "string") return null;
  try {
    return new URL(url).protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}
