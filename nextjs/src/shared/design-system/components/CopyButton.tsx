"use client";

import { useState } from "react";
import { Button } from "../ui/button";

interface CopyButtonProps {
  text: string;
  labels: { copy: string; copied: string; failed: string };
}

export function CopyButton({ text, labels }: CopyButtonProps) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <span className="inline-flex items-center gap-3">
      <Button
        variant="outline"
        size="sm"
        className="font-semibold"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setState("copied");
          } catch {
            setState("failed");
          }
        }}
      >
        {labels.copy}
      </Button>
      <span aria-live="polite" className="text-sm text-muted-foreground">
        {state === "copied" ? labels.copied : state === "failed" ? labels.failed : ""}
      </span>
    </span>
  );
}
