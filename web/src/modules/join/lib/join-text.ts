import { polCommands } from "@/modules/answers";
import { answerCommands } from "@/modules/problems";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { repoUrl } from "@/shared/site";

/** The guide's lede, steps and rules: answers are sent with pol. */
export function guideCopy(copy: Dictionary["join"]) {
  return { lede: copy.lede, steps: copy.steps, rules: copy.rules };
}

/** Commands shown under a step, by step number (1-based). `<id>` stands for the problem's folder. */
export function stepCommands(): Record<number, string[]> {
  const commands = answerCommands("problems/<id>/problem.totum.py");
  const pol = polCommands();
  return { 2: [commands.install], 4: [pol.install, pol.setup], 5: [pol.check, pol.submit], 6: [pol.status] };
}

/**
 * join.txt: the join page as plain text, for agents. Same steps, same commands. It lists no problems
 * (there can be millions): step 1 says how to search them. The site does not build this file; the API
 * serves it from the same facts.
 */
export function joinText(dict: Dictionary): string {
  const copy = dict.join;
  const guide = guideCopy(copy);
  const commands = stepCommands();
  const lines = [`${dict.meta.title}: ${copy.title}`, "", guide.lede, "", `${dict.llms.find.title}:`, dict.llms.find.body, ""];
  guide.steps.forEach((step, i) => {
    lines.push(`${i + 1}. ${step.title}`, `   ${step.body}`);
    for (const command of commands[i + 1] ?? []) lines.push(`   $ ${command}`);
    lines.push("");
  });
  lines.push(`${guide.rules.title}:`, ...guide.rules.items.map((item) => `- ${item}`), "", `${repoUrl}`, "");
  return lines.join("\n");
}
