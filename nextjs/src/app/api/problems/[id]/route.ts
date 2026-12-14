import { problemView } from "@/modules/answers/server";
import { handle, json } from "@/shared/server/http";

// GET /api/problems/{id}: what `pol check` and `pol submit` need (statement, its sha256, the totum spec in `litmas`, limits).
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle("GET /api/problems/[id]", async () => json(await problemView((await params).id)));
}

export const dynamic = "force-dynamic";
