import { applyVerdicts, authenticateWorker, JUDGE } from "@/modules/answers/server";
import { handle, json, readJson } from "@/shared/server/http";

// POST /api/batches/{id}/verdicts: the judge's verdicts (docs/answer-protocol.md 4.4). The size cap fits
// VERDICTS_MAX verdicts at the schema's largest (about 25 KB of text each), even if every character were
// escaped to six bytes: a full batch must never be refused for its size.
const MAX_BYTES = 8_000_000;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle("POST /api/batches/[id]/verdicts", async () => {
    const identity = await authenticateWorker(request, JUDGE);
    return json(await applyVerdicts(identity, (await params).id, await readJson(request, MAX_BYTES)));
  });
}

export const dynamic = "force-dynamic";
