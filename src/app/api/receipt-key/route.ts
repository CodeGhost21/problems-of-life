import { receiptPublicKey } from "@/shared/server/crypto/receipts";
import { handle, json } from "@/shared/server/http";

// GET /api/receipt-key: the public key that checks receipt signatures.
export async function GET() {
  return handle("GET /api/receipt-key", async () => json(receiptPublicKey(), 200, { "cache-control": "public, max-age=3600" }));
}

export const dynamic = "force-dynamic";
