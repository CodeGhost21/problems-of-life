import { submissionStatus } from "@/modules/answers/server";
import { bearer, handle, json } from "@/shared/server/http";

// GET /api/submissions/{id}: the status of one answer. With the receipt's read token (Authorization:
// Bearer) it also gives the checker's reason and what the answer proved instead.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle("GET /api/submissions/[id]", async () => json(await submissionStatus((await params).id, bearer(request))));
}

export const dynamic = "force-dynamic";
