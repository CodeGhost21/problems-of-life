import { LitmusStrip, StatusBadge } from "@/shared/design-system";
import type { RowStatus } from "../lib/catalog";

/**
 * A problem's status as a strip and a text badge, side by side (colour is never the only signal).
 * A problem being stated gets a blank, dashed strip: there is nothing to dip yet.
 */
export function StatusMark({ status, label, progress = 0.15, badge = true }: { status: RowStatus; label: string; progress?: number; badge?: boolean }) {
  if (status === "stated") {
    return (
      <span className="inline-flex items-center gap-2">
        <span aria-hidden="true" className="block h-10 w-3.5 shrink-0 rounded-sm border border-dashed border-muted-foreground" />
        {badge && (
          <span className="rounded-full border border-dashed border-muted-foreground px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-muted-foreground">
            {label}
          </span>
        )}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2">
      <LitmusStrip status={status} progress={progress} />
      {badge && <StatusBadge status={status} label={label} />}
    </span>
  );
}
