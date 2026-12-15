import { Check, Copy } from "lucide-react";
import { useState } from "react";

/** The prompt in monospace, with a copy icon in its corner. */
export function PromptBox({ text, label, done }: { text: string; label: string; done: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="relative rounded-lg border border-line bg-paper p-3 pe-12">
      <p className="font-mono text-sm [overflow-wrap:anywhere]">{text}</p>
      <button
        type="button"
        aria-label={copied ? done : label}
        title={copied ? done : label}
        className="absolute end-2 top-2 grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-band hover:text-ink"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? <Check aria-hidden className="size-4 text-litmus" /> : <Copy aria-hidden className="size-4" />}
      </button>
      <span aria-live="polite" className="sr-only">{copied ? done : ""}</span>
    </div>
  );
}
