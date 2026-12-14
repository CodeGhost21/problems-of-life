import { authenticateWorker, JUDGE, judgeInputs } from "@/modules/answers/server";
import { handle, json } from "@/shared/server/http";

// POST /api/batches/{id}/judge-inputs: what the judge job reads (docs/answer-protocol.md 4.3).
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle("POST /api/batches/[id]/judge-inputs", async () => {
    const identity = await authenticateWorker(request, JUDGE);
    return json(await judgeInputs(identity, (await params).id));
  });
}

export const dynamic = "force-dynamic";
