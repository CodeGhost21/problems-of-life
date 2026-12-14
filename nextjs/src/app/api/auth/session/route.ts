import type { NextRequest } from "next/server";
import { readSession, SESSION_COOKIE } from "@/shared/server/auth/web-session";
import { json } from "@/shared/server/http";

// GET /api/auth/session: who is signed in, as { user } or { user: null }. Pages stay static and ask
// here from the browser.
export async function GET(request: NextRequest) {
  return json({ user: await readSession(request.cookies.get(SESSION_COOKIE)?.value) });
}

export const dynamic = "force-dynamic";
