import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, siteOrigin } from "@/shared/server/auth/web-session";
import { defaultLocale, hasLocale } from "@/shared/i18n/config";

// POST /api/auth/logout (form field `lang`): forget the session cookie and go to that language's
// home page. POST, so a link on another site cannot sign anyone out.
export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const lang = String(form?.get("lang") ?? "");
  const response = NextResponse.redirect(new URL(`/${hasLocale(lang) ? lang : defaultLocale}`, siteOrigin(request)), 303);
  response.cookies.delete(SESSION_COOKIE);
  return response;
}

export const dynamic = "force-dynamic";
