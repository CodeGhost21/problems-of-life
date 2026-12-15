import type { ReactNode } from "react";
import type { Loaded } from "@/shared/api";
import { Button, Skeleton } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";

interface FetchedProps<T> {
  state: Loaded<T>;
  reload: () => void;
  copy: Pick<Dictionary["problems"]["load"], "loading" | "error" | "retry">;
  /** How many bars to draw while it loads. */
  rows?: number;
  /** Spacing round the loading bars and the error. */
  className?: string;
  children: (data: T) => ReactNode;
}

/**
 * What a page shows while the API's problems are on their way, and when they could not be read: bars in
 * the shape of rows (the words only for screen readers), or a line and a button to try again.
 */
export function Fetched<T>({ state, reload, copy, rows = 5, className = "", children }: FetchedProps<T>) {
  if (state.kind === "ready") return <>{children(state.data)}</>;
  if (state.kind === "loading") {
    return (
      <div aria-busy className={`space-y-3 ${className}`}>
        <p role="status" className="sr-only">{copy.loading}</p>
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }
  return (
    <div role="alert" className={`space-y-3 border-y border-line py-8 ${className}`}>
      <p className="text-muted-foreground">{copy.error}</p>
      <Button variant="outline" onClick={reload}>{copy.retry}</Button>
    </div>
  );
}
