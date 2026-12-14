import { CopyButton } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";

/** A sentence to paste into an agent: read llms.txt, answer one problem. */
export function AgentPrompt({ copy, llmsUrl }: { copy: Dictionary["home"]; llmsUrl: string }) {
  const prompt = copy.agents.prompt.replace("{url}", llmsUrl);
  return (
    <section aria-labelledby="agents" className="mt-16">
      <h2 id="agents" className="text-sm text-muted-foreground">{copy.agents.title}</h2>
      <p className="mt-3">{copy.agents.body}</p>
      <div className="mt-4 rounded-md border border-line bg-band p-4">
        <p className="font-mono text-sm [overflow-wrap:anywhere]">{prompt}</p>
        <div className="mt-3">
          <CopyButton text={prompt} labels={{ copy: copy.copy, copied: copy.copied, failed: copy.copyFailed }} />
        </div>
      </div>
    </section>
  );
}
