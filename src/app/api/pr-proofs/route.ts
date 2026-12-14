import { authenticateWorker, PR_REPORT, recordPrProof } from "@/modules/answers/server";
import { handle, json, readJson } from "@/shared/server/http";

// POST /api/pr-proofs: judge-answer.yml reports a proved answer it merged (docs/answer-protocol.md 5.4).
export async function POST(request: Request) {
  return handle("POST /api/pr-proofs", async () => {
    const identity = await authenticateWorker(request, PR_REPORT);
    return json(await recordPrProof(identity, await readJson(request, 4_096)));
  });
}

export const dynamic = "force-dynamic";
