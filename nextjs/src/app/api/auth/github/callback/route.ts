import { NextResponse, type NextRequest } from "next/server";
import { oauthConfig, userFromCode } from "@/shared/server/auth/github-login";
import { cookieOptions, SESSION_COOKIE, SESSION_DAYS, safeNext, signSession, siteOrigin, STATE_COOKIE } from "@/shared/server/auth/web-session";
import { log } from "@/shared/server/log";
import { defaultLocale, hasLocale } from "@/shared/i18n/config";

const localeOf = (path: string) => {
  const first = path.split(/[/?#]/)[1] ?? "";
  return hasLocale(first) ? first : defaultLocale;
};

// GET /api/auth/github/callback?code=…&state=…: GitHub sends the browser back here. The state must
// match the cookie set on the way out; then the code becomes the user's public profile and a session.
export async function GET(request: NextRequest) {
  const config = oauthConfig();
  const saved = parseState(request.cookies.get(STATE_COOKIE)?.value);
  const next = safeNext(saved?.next, "/en/dashboard");
  const fail = (reason: string) => {
    const login = new URL(`/${localeOf(next)}/login`, siteOrigin(request));
    login.searchParams.set("error", reason);
    const response = NextResponse.redirect(login);
    response.cookies.delete(STATE_COOKIE);
    return response;
  };

  if (!config) return fail("not-configured");
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  if (request.nextUrl.searchParams.get("error")) return fail("denied");
  if (!code || !state || !saved || saved.state !== state) return fail("expired");

  try {
    const user = await userFromCode(config, code);
    const response = NextResponse.redirect(new URL(next, siteOrigin(request)));
    response.cookies.set(SESSION_COOKIE, await signSession(user), cookieOptions(SESSION_DAYS * 86_400));
    response.cookies.delete(STATE_COOKIE);
    return response;
  } catch (error) {
    log.error("github login failed", { error });
    return fail("failed");
  }
}

function parseState(value: string | undefined): { state: string; next: string } | null {
  try {
    const parsed = JSON.parse(value ?? "") as { state?: unknown; next?: unknown };
    return typeof parsed.state === "string" && typeof parsed.next === "string" ? { state: parsed.state, next: parsed.next } : null;
  } catch {
    return null;
  }
}

export const dynamic = "force-dynamic";
