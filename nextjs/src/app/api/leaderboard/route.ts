import { leaderboard } from "@/modules/answers/server";
import { handle, json } from "@/shared/server/http";

// GET /api/leaderboard: who proved what, first proofs first.
export async function GET() {
  return handle("GET /api/leaderboard", async () => json({ rows: await leaderboard() }, 200, { "cache-control": "public, max-age=30" }));
}

export const dynamic = "force-dynamic";
