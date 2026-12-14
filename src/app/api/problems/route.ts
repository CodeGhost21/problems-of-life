import { problemList } from "@/modules/answers/server";
import { handle, json } from "@/shared/server/http";

// GET /api/problems: every problem answers can be sent to, with its pinned statement and limits.
export async function GET() {
  return handle("GET /api/problems", async () => json({ problems: await problemList() }));
}

export const dynamic = "force-dynamic";
