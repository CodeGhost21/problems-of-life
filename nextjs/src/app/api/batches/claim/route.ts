import { authenticateWorker, CLAIM, claimBatch } from "@/modules/answers/server";
import { ApiError, handle, json, readJson } from "@/shared/server/http";

// POST /api/batches/claim: a verify.yml run takes its batch (docs/answer-protocol.md 4.1).
export async function POST(request: Request) {
  return handle("POST /api/batches/claim", async () => {
    const identity = await authenticateWorker(request, CLAIM);
    const body = (await readJson(request, 4_096)) as { batchId?: unknown };
    if (typeof body?.batchId !== "string") throw new ApiError(400, "bad_request", "Send { batchId }.");
    return json(await claimBatch(identity, body.batchId));
  });
}

export const dynamic = "force-dynamic";
