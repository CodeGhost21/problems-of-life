import { NextResponse, type NextRequest } from "next/server";
import { locales, negotiate } from "@/shared/i18n/config";

// Sends any path without a language prefix to the best match for the browser's languages.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasLocale = locales.some((locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`));
  if (hasLocale) return;

  request.nextUrl.pathname = `/${negotiate(request.headers.get("accept-language"))}${pathname}`;
  return NextResponse.redirect(request.nextUrl);
}

export const config = {
  // Skip Next internals and files with an extension (favicon.ico, robots.txt, images).
  matcher: ["/((?!_next|.*\\..*).*)"],
};
