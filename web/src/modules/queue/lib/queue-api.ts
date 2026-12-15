import { getPublic } from "@/shared/api";
import type { QueueKind, QueuePage } from "../types";

/** The public queue: the first `limit` items (oldest first) of one kind, or of all. No sign-in. */
export function fetchQueue(kind: QueueKind | "all", limit: number) {
  const query = new URLSearchParams({ limit: String(limit) });
  if (kind !== "all") query.set("kind", kind);
  return getPublic<QueuePage>(`/api/queue?${query}`);
}
