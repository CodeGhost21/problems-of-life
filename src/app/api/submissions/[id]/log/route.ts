import { submissionLog } from "@/modules/answers/server";
import { bearer, handle, json } from "@/shared/server/http";

// GET /api/submissions/{id}/log: the end of a failed answer's log, for its owner (read token).
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle("GET /api/submissions/[id]/log", async () => json(await submissionLog((await params).id, bearer(request))));
}

export const dynamic = "force-dynamic";
