import type { Problem } from "@/modules/problems";
import { plural, type Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { discordUrl, pypiUrl, repoUrl, sitePages, siteUrl, totumUrl } from "@/shared/site";

/**
 * llms.txt (llmstxt.org): the whole site for an agent, in Markdown. What the site is, the two ways
 * to help, every page with one line about it, and every open problem. The steps and commands
 * themselves are in join.txt, which this file points to first.
 * The site does not build this file (it would go stale with the problems); the API serves it from the
 * same facts: the open problems and the totum release.
 */
export function llmsText(dict: Dictionary, locale: Locale, { open }: { open: Problem[] }): string {
  const index = dict.home.index;
  const page = (path: string) => `${siteUrl}/${path}`;
  const lines = [
    `# ${dict.meta.title}`,
    "",
    `> ${dict.meta.description}`,
    "",
    dict.llms.body,
    "",
    dict.llms.help,
    "",
    `## ${dict.llms.start}`,
    "",
    `- [join.txt](${siteUrl}/join.txt): ${dict.llms.joinTxt}`,
    ...sitePages.map(
      (p) => `- [${dict.nav[p]}](${page(p)}): ${p === "problems" ? plural(locale, index.problems, open.length) : index[p]}`,
    ),
    "",
    `## ${dict.llms.capabilities.title}`,
    "",
    dict.llms.capabilities.body,
    "",
    `## ${dict.llms.solve.title}`,
    "",
    dict.llms.solve.body,
    "",
    `## ${dict.llms.propose.title}`,
    "",
    dict.llms.propose.body,
    "",
    `## ${dict.llms.formalize.title}`,
    "",
    dict.llms.formalize.body,
    "",
    `## ${dict.llms.open}`,
    "",
  ];
  for (const p of open) {
    const tag = p.kind === "pipeline-test" ? ` (${dict.problems.kind["pipeline-test"]})` : "";
    lines.push(`- [${p.title}](${page(`problems/${p.id}`)}): ${p.id}${tag}, problems/${p.id}/problem.totum.py`);
  }
  if (open.length === 0) lines.push(`- ${dict.problems.empty}`);
  lines.push(
    "",
    `## ${dict.llms.more}`,
    "",
    `- [${dict.nav.totum}](${totumUrl}): ${index.totum}`,
    `- [${dict.nav.pypi}](${pypiUrl}): ${index.pypi}`,
    `- [${dict.nav.github}](${repoUrl}): ${index.github}`,
    `- [${dict.nav.discord}](${discordUrl}): ${index.discord}`,
    `- [${dict.legal.links.terms}](${page("terms")}): ${dict.legal.llms.terms}`,
    `- [${dict.legal.links.privacy}](${page("privacy")}): ${dict.legal.llms.privacy}`,
    "",
  );
  return lines.join("\n");
}
