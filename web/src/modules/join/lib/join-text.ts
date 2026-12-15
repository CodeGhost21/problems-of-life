import { polCommands } from "@/modules/answers";
import { answerCommands, type Problem } from "@/modules/problems";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { repoUrl, siteUrl } from "@/shared/site";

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

/** What join.txt needs beside the words: the open problems. */
export interface JoinFacts {
  open: Problem[];
}

/**
 * join.txt: the join page as plain text, for agents. Same steps, same commands, every open problem.
 * The site does not build this file (it would go stale with the problems); the API serves it from the
 * same facts.
 */
export function joinText(dict: Dictionary, locale: string, { open }: JoinFacts): string {
  const copy = dict.join;
  const guide = guideCopy(copy);
  const commands = stepCommands();
  const lines = [`${dict.meta.title}: ${copy.title}`, "", guide.lede, "", `${copy.problemsTitle}:`];
  for (const p of open) {
    const tag = p.kind === "pipeline-test" ? ` (${dict.problems.kind["pipeline-test"]})` : "";
    lines.push(
      `- ${p.id}: ${p.title}${tag}`,
      `  theorem: ${p.theorem}`,
      `  file to change: problems/${p.id}/problem.totum.py`,
      `  pinned statement: problems/${p.id}/statement.txt`,
      `  page: ${siteUrl}/problems/${p.id}`,
    );
  }
  if (open.length === 0) lines.push(`- ${dict.problems.empty}`);
  lines.push("");
  guide.steps.forEach((step, i) => {
    lines.push(`${i + 1}. ${step.title}`, `   ${step.body}`);
    for (const command of commands[i + 1] ?? []) lines.push(`   $ ${command}`);
    lines.push("");
  });
  lines.push(`${guide.rules.title}:`, ...guide.rules.items.map((item) => `- ${item}`), "", `${repoUrl}`, "");
  return lines.join("\n");
}
