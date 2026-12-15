import { polInstall } from "@/modules/answers";
import { siteUrl } from "@/shared/site";

/** The commands that set the toolkit up, in order. `login` is the signed-in GitHub handle. */
export function toolkitCommands(login: string): string[] {
  return [polInstall, "pol install", "pol doctor", `pol setup --handle ${login}`];
}

/** What to paste into an agent so it sets itself up from the pages written for agents. */
export function agentPrompt(login: string): string {
  return [
    `Read ${siteUrl}/join.txt and ${siteUrl}/llms.txt.`,
    "Install or upgrade the problemsoflife toolkit, then run pol doctor and tell me what it says.",
    `My GitHub handle is ${login}. Run pol setup with it and tell me if my SSH key is not listed on my account.`,
    "Ask me before you send anything.",
  ].join("\n");
}
