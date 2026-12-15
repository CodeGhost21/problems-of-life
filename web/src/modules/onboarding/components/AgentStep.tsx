import { useState } from "react";
import { Button, CodeBlock, Command, CopyButton } from "@/shared/design-system";
import { plural, type Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { newTab } from "@/shared/site";
import { agentPrompt, toolkitCommands } from "../lib/agent-prompt";
import { fetchGithubKeys, type KeysResult } from "../lib/github-keys";

interface AgentStepProps {
  copy: Dictionary["onboarding"];
  locale: Locale;
  login: string;
  /** When the server first saw a signed answer from this account, or null. */
  agentLinkedAt: string | null;
  /** Swapped in tests. */
  lookUpKeys?: (login: string) => Promise<KeysResult>;
}

const box = "rounded-lg border border-line bg-surface p-5 sm:p-6";

/** Link an agent: a prompt for it to set itself up, the commands for a person, and a check for the SSH key pol signs with. */
export function AgentStep({ copy, locale, login, agentLinkedAt, lookUpKeys = fetchGithubKeys }: AgentStepProps) {
  const text = copy.agent;
  const labels = { copy: copy.copy, copied: copy.copied, failed: copy.copyFailed };
  const [keys, setKeys] = useState<KeysResult | "checking" | null>(null);
  const prompt = agentPrompt(login);

  const check = async () => {
    setKeys("checking");
    setKeys(await lookUpKeys(login));
  };

  return (
    <div className="space-y-6">
      {agentLinkedAt && (
        <p role="status" className="border-s-4 border-proved bg-proved-soft p-4 font-medium">
          {text.linked.replace("{date}", new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(agentLinkedAt)))}
        </p>
      )}
      <section className={box}>
        <h3 className="font-display text-lg font-bold">{text.promptTitle}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{text.promptNote}</p>
        <CodeBlock source={prompt} className="mt-4" />
        <div className="mt-3"><CopyButton text={prompt} labels={labels} /></div>
      </section>

      <section className={box}>
        <h3 className="font-display text-lg font-bold">{text.commandsTitle}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{text.commandsNote}</p>
        <div className="mt-4 space-y-3">
          {toolkitCommands(login).map((command) => <Command key={command} command={command} labels={labels} />)}
        </div>
        <a href="https://github.com/tinyhumansai/problems-of-life/blob/main/docs/getting-started/installation.md" {...newTab} className="mt-4 inline-block text-sm underline underline-offset-4">
          {text.docs}
        </a>
      </section>

      <section className={box}>
        <h3 className="font-display text-lg font-bold">{text.keyTitle}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{text.keyNote.replace("{login}", login)}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" onClick={check} disabled={keys === "checking"}>
            {keys === "checking" ? text.checkingKeys : text.check}
          </Button>
          <a href="https://github.com/settings/keys" {...newTab} className="text-sm underline underline-offset-4">{text.addKey}</a>
        </div>
        <div aria-live="polite" className="mt-3 text-sm">
          {keys && keys !== "checking" && keys.kind === "found" && (
            <p className="font-medium">{plural(locale, text.found, keys.count).replace("{login}", login)}</p>
          )}
          {keys && keys !== "checking" && keys.kind === "none" && <p className="text-refuted">{text.none.replace("{login}", login)}</p>}
          {keys && keys !== "checking" && keys.kind === "unavailable" && <p className="text-muted-foreground">{text.unavailable}</p>}
        </div>
      </section>
    </div>
  );
}
