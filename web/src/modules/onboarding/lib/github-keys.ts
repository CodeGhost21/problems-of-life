/** What GitHub lists as the SSH keys of an account. */
export type KeysResult = { kind: "found"; count: number } | { kind: "none" } | { kind: "unavailable" };

/**
 * The SSH authentication keys on a GitHub account, from the public list (the same one pol checks:
 * https://github.com/<handle>.keys). Nothing private is sent: the handle is already public.
 */
export async function fetchGithubKeys(login: string, fetcher: typeof fetch = fetch): Promise<KeysResult> {
  try {
    const response = await fetcher(`https://api.github.com/users/${encodeURIComponent(login)}/keys`, {
      headers: { accept: "application/vnd.github+json" },
    });
    if (!response.ok) return { kind: "unavailable" };
    const keys: unknown = await response.json();
    if (!Array.isArray(keys)) return { kind: "unavailable" };
    return keys.length > 0 ? { kind: "found", count: keys.length } : { kind: "none" };
  } catch {
    return { kind: "unavailable" };
  }
}
