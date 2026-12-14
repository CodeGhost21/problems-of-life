import "server-only";
import { randomBytes } from "node:crypto";
import { jwtVerify, SignJWT } from "jose";

// Who is signed in on the website: a GitHub account, kept in a signed, httpOnly cookie for 7 days.
// It holds only the public profile (id, handle, name, picture), never a GitHub token. Separate from
// pol, which proves who sent an answer with an SSH signature on every request.

export const SESSION_COOKIE = "pol_session";
export const STATE_COOKIE = "pol_login_state";
export const SESSION_DAYS = 7;

export interface WebUser {
  id: number;
  login: string;
  name: string | null;
  avatarUrl: string;
}

let devSecret: Uint8Array | undefined;

/** SESSION_SECRET (32+ characters). Development without one gets a throwaway secret per process. */
function secret(): Uint8Array {
  const value = process.env.SESSION_SECRET;
  if (value && value.length >= 32) return new TextEncoder().encode(value);
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET must be set (32+ characters) in production");
  devSecret ??= randomBytes(32);
  return devSecret;
}

export async function signSession(user: WebUser, now = new Date()): Promise<string> {
  return new SignJWT({ login: user.login, name: user.name, avatarUrl: user.avatarUrl })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(user.id))
    .setIssuedAt(Math.floor(now.getTime() / 1000))
    .setExpirationTime(Math.floor(now.getTime() / 1000) + SESSION_DAYS * 86_400)
    .setAudience("problems-of-life/web")
    .sign(secret());
}

/** The signed-in user, or null for a missing, tampered or expired cookie. */
export async function readSession(token: string | undefined, now = new Date()): Promise<WebUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), {
      algorithms: ["HS256"],
      audience: "problems-of-life/web",
      currentDate: now,
    });
    const id = Number(payload.sub);
    if (!Number.isSafeInteger(id) || typeof payload.login !== "string" || typeof payload.avatarUrl !== "string") return null;
    return { id, login: payload.login, name: typeof payload.name === "string" ? payload.name : null, avatarUrl: payload.avatarUrl };
  } catch {
    return null;
  }
}

/** Where to go after signing in: a path on this site only, never another origin. */
export function safeNext(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}

/**
 * The site's own address, for redirects. SITE_URL when set (always, in production). Without it, in
 * development, the address the browser used, as a proxy such as tailscale serve forwards it.
 */
export function siteOrigin(request: { nextUrl: URL; headers: Headers }): string {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (process.env.NODE_ENV === "production" || !host || !/^[\w.-]+(:\d+)?$/.test(host)) return request.nextUrl.origin;
  const proto = request.headers.get("x-forwarded-proto") === "https" ? "https" : "http";
  return `${proto}://${host}`;
}

export function cookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}
