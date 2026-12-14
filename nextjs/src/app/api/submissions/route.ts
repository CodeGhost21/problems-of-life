import { submitAnswer, SUBMIT_BODY_MAX_BYTES } from "@/modules/answers/server";
import { clientIp, handle, json, rateLimiter, readJson } from "@/shared/server/http";

// POST /api/submissions: a signed answer (docs/answer-protocol.md section 2).
const perIp = rateLimiter(30);

export async function POST(request: Request) {
  return handle("POST /api/submissions", async () => {
    perIp(clientIp(request));
    const { status, body } = await submitAnswer(await readJson(request, SUBMIT_BODY_MAX_BYTES));
    return json(body, status);
  });
}

export const dynamic = "force-dynamic";
