import { DiscordIcon, GitHubIcon, PythonIcon } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { discordUrl, newTab, pypiUrl, repoUrl } from "@/shared/site";

type Social = "github" | "discord" | "totum";

/**
 * GitHub, Discord and totum on PyPI (the Python verifier), as icon links that open in a new tab.
 * `only` picks some of them: the header keeps GitHub, the footer has all three.
 */
export function SocialLinks({
  labels,
  className = "",
  only = ["github", "discord", "totum"],
}: {
  labels: Dictionary["nav"]["links"];
  className?: string;
  only?: Social[];
}) {
  const all = {
    github: { href: repoUrl, label: labels.github, Icon: GitHubIcon },
    discord: { href: discordUrl, label: labels.discord, Icon: DiscordIcon },
    totum: { href: pypiUrl, label: labels.totum, Icon: PythonIcon },
  };
  const links = only.map((name) => all[name]);
  return (
    <ul className={`flex items-center ${className}`}>
      {links.map(({ href, label, Icon }) => (
        <li key={href}>
          <a
            {...newTab}
            href={href}
            aria-label={label}
            title={label}
            className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-band hover:text-ink"
          >
            <Icon className="size-4" />
          </a>
        </li>
      ))}
    </ul>
  );
}
