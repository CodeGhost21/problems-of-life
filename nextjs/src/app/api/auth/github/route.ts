import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { authorizeUrl, devLoginHandle, oauthConfig, publicUser } from "@/shared/server/auth/github-login";
import { cookieOptions, SESSION_COOKIE, SESSION_DAYS, safeNext, signSession, siteOrigin, STATE_COOKIE } from "@/shared/server/auth/web-session";
import { log } from "@/shared/server/log";
import { defaultLocale, hasLocale } from "@/shared/i18n/config";

const localeOf = (path: string) => {
  const first = path.split(/[/?#]/)[1] ?? "";
  return hasLocale(first) ? first : defaultLocale;
};

// GET /api/auth/github?next=/en/dashboard: off to GitHub to sign in. A random state, kept in a
// short-lived cookie, ties the callback to this browser.
export async function GET(request: NextRequest) {
  const next = safeNext(request.nextUrl.searchParams.get("next"), "/en/dashboard");
  const origin = siteOrigin(request);
  const login = new URL(`/${localeOf(next)}/login`, origin);

  const dev = devLoginHandle();
  if (dev) {
    try {
      const response = NextResponse.redirect(new URL(next, origin));
      response.cookies.set(SESSION_COOKIE, await signSession(await publicUser(dev)), cookieOptions(SESSION_DAYS * 86_400));
      return response;
    } catch (error) {
      log.error("dev login failed", { error });
      login.searchParams.set("error", "failed");
      return NextResponse.redirect(login);
    }
  }

  const config = oauthConfig();
  if (!config) {
    login.searchParams.set("error", "not-configured");
    return NextResponse.redirect(login);
  }
  const state = randomBytes(24).toString("base64url");
  const response = NextResponse.redirect(authorizeUrl(config, state));
  response.cookies.set(STATE_COOKIE, JSON.stringify({ state, next }), cookieOptions(10 * 60));
  return response;
}

export const dynamic = "force-dynamic";
