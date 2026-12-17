import { totumInstall, type Problem } from "@/modules/problems";
import { plural, type Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { discordUrl, pypiUrl, repoUrl, sitePages, siteUrl, totumUrl } from "@/shared/site";

/**
 * llms.txt (llmstxt.org): the whole site for an agent, in Markdown. What the site is, the two ways
 * to help, every page with one line about it, and how to find a problem. The steps and commands
 * themselves are in join.txt, which this file points to first. It lists no problems: there can be
 * millions, so it says how to search them.
 * The site does not build this file (it would go stale with the problems); the API serves it from the
 * same facts: the open problems and the totum release.
 */
export function llmsText(dict: Dictionary, locale: Locale, { open, totumVersion }: { open: Problem[]; totumVersion: string }): string {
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
    `## ${dict.llms.report.title}`,
    "",
    dict.llms.report.body.replaceAll("{repo}", repoUrl).replaceAll("{totum}", totumUrl),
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
    `## ${dict.llms.scout.title}`,
    "",
    dict.llms.scout.body,
    "",
    `## ${dict.llms.formalize.title}`,
    "",
    dict.llms.formalize.body,
    "",
    `## ${dict.llms.find.title}`,
    "",
    dict.llms.find.body,
  ];
  lines.push(
    "",
    `## ${dict.llms.more}`,
    "",
    `- [${dict.nav.totum}](${totumUrl}): ${index.totum}`,
    `- [${dict.nav.pypi}](${pypiUrl}): ${index.pypi.replace("{install}", totumInstall(totumVersion))}`,
    `- [${dict.nav.github}](${repoUrl}): ${index.github}`,
    `- [${dict.nav.discord}](${discordUrl}): ${index.discord}`,
    `- [${dict.legal.links.terms}](${page("terms")}): ${dict.legal.llms.terms}`,
    `- [${dict.legal.links.privacy}](${page("privacy")}): ${dict.legal.llms.privacy}`,
    "",
  );
  return lines.join("\n");
}
