import { StatusBadge } from "@/shared/design-system";
import type { RowStatus } from "../lib/catalog";

/**
 * A problem's status as a text badge (colour is never the only signal).
 */
export function StatusMark({ status, label }: { status: RowStatus; label: string }) {
  if (status === "stated") {
    return <span className="rounded-full border border-dashed border-muted-foreground px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-muted-foreground">{label}</span>;
  }
  return <StatusBadge status={status} label={label} />;
}
