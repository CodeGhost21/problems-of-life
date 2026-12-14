import { authenticateWorker, LEDGER, reserveLedgerFile } from "@/modules/answers/server";
import { handle, json } from "@/shared/server/http";

// POST /api/ledger/reserve: the next file for branch `ledger` (docs/answer-protocol.md section 6).
export async function POST(request: Request) {
  return handle("POST /api/ledger/reserve", async () => {
    const identity = await authenticateWorker(request, LEDGER);
    return json(await reserveLedgerFile(identity));
  });
}

export const dynamic = "force-dynamic";
