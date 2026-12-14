import "server-only";
import type { WebUser } from "./web-session";

// Sign in with GitHub (an OAuth App). We ask for no scope, so GitHub shares the public profile only:
// no repositories, no email. The access token is used once, to read who signed in, and dropped.

export interface OAuthConfig {
  clientId: string;
  clientSecret: string;
  /** The site's address, as registered as the App's homepage; the callback is under it. */
  siteUrl: string;
}

/** The OAuth App's settings, or null when they are not set (the login page then says so). */
export function oauthConfig(): OAuthConfig | null {
  const clientId = process.env.GITHUB_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GITHUB_OAUTH_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret, siteUrl: (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "") };
}

export const callbackPath = "/api/auth/github/callback";

export function authorizeUrl(config: OAuthConfig, state: string): string {
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.siteUrl + callbackPath);
  url.searchParams.set("state", state);
  url.searchParams.set("allow_signup", "true");
  return url.toString();
}

type Fetch = typeof fetch;

/** Trades the code GitHub sent back for the user's public profile. Throws when GitHub says no. */
export async function userFromCode(config: OAuthConfig, code: string, fetchImpl: Fetch = fetch): Promise<WebUser> {
  const tokenResponse = await fetchImpl("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code,
      redirect_uri: config.siteUrl + callbackPath,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const token = (await tokenResponse.json().catch(() => ({}))) as { access_token?: string; error?: string };
  if (!tokenResponse.ok || !token.access_token) throw new Error(`GitHub refused the code: ${token.error ?? tokenResponse.status}`);

  const userResponse = await fetchImpl("https://api.github.com/user", {
    headers: { accept: "application/vnd.github+json", authorization: `Bearer ${token.access_token}`, "user-agent": "problems-of-life" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!userResponse.ok) throw new Error(`GitHub did not return the user: ${userResponse.status}`);
  const user = (await userResponse.json()) as { id: number; login: string; name: string | null; avatar_url: string };
  return { id: user.id, login: user.login, name: user.name, avatarUrl: user.avatar_url };
}

/**
 * Development only: DEV_LOGIN_AS=<handle> signs in as that public GitHub account without an OAuth
 * App, so the dashboard can be tried locally. Ignored unless NODE_ENV is "development".
 */
export function devLoginHandle(): string | null {
  if (process.env.NODE_ENV !== "development") return null;
  const handle = process.env.DEV_LOGIN_AS;
  return handle && /^[A-Za-z0-9-]{1,39}$/.test(handle) ? handle : null;
}

export async function publicUser(handle: string, fetchImpl: Fetch = fetch): Promise<WebUser> {
  const response = await fetchImpl(`https://api.github.com/users/${handle}`, {
    headers: { accept: "application/vnd.github+json", "user-agent": "problems-of-life" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`No public GitHub account ${handle}: ${response.status}`);
  const user = (await response.json()) as { id: number; login: string; name: string | null; avatar_url: string };
  return { id: user.id, login: user.login, name: user.name, avatarUrl: user.avatar_url };
}
