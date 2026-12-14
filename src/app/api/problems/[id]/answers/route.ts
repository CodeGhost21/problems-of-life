import { problemAnswers } from "@/modules/answers/server";
import { handle, json } from "@/shared/server/http";

// GET /api/problems/{id}/answers: the latest answers to a problem and who proved it first.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle("GET /api/problems/[id]/answers", async () => {
    const limit = Number(new URL(request.url).searchParams.get("limit") ?? "50");
    return json(await problemAnswers((await params).id, Number.isFinite(limit) ? limit : 50), 200, { "cache-control": "public, max-age=10" });
  });
}

export const dynamic = "force-dynamic";
