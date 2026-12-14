import { ackLedgerFile, authenticateWorker, LEDGER } from "@/modules/answers/server";
import { handle, json, readJson } from "@/shared/server/http";

// POST /api/ledger/ack: the workflow pushed the file; mark its answers as published.
export async function POST(request: Request) {
  return handle("POST /api/ledger/ack", async () => {
    const identity = await authenticateWorker(request, LEDGER);
    return json(await ackLedgerFile(identity, await readJson(request, 4_096)));
  });
}

export const dynamic = "force-dynamic";
