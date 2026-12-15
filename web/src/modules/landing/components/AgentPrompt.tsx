import { CopyButton } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";

/** A card with a sentence to paste into an agent: read llms.txt, answer one problem. */
export function AgentPrompt({ copy, llmsUrl }: { copy: Dictionary["home"]; llmsUrl: string }) {
  const prompt = copy.agents.prompt.replace("{url}", llmsUrl);
  return (
    <section aria-labelledby="agents" className="rounded-xl border border-line bg-surface p-5 shadow-sm sm:p-6 lg:mt-2">
      <h2 id="agents" className="font-display font-bold">{copy.agents.title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{copy.agents.body}</p>
      <p className="mt-4 rounded-md bg-band p-3 font-mono text-sm [overflow-wrap:anywhere]">{prompt}</p>
      <div className="mt-3">
        <CopyButton text={prompt} labels={{ copy: copy.copy, copied: copy.copied, failed: copy.copyFailed }} />
      </div>
    </section>
  );
}
