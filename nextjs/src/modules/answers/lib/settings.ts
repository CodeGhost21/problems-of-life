import "server-only";
import { collections } from "@/shared/server/db/collections";

// The intake switch [LTS]: "open" takes answers, "closed" refuses them all with 503 while everything
// already queued is still checked. Set it with deploy/README.md's mongosh line; read here every 5 seconds.

let cached: { at: number; open: boolean } | undefined;

export async function intakeOpen(): Promise<boolean> {
  if (cached && Date.now() - cached.at < 5_000) return cached.open;
  const { settings } = await collections();
  const doc = await settings.findOne({ _id: "intake" });
  const open = doc?.value !== "closed";
  cached = { at: Date.now(), open };
  return open;
}

export function resetSettingsForTests(): void {
  cached = undefined;
}
