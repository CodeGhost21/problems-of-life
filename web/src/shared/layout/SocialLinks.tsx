import { DiscordIcon, GitHubIcon, PythonIcon } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { discordUrl, newTab, pypiUrl, repoUrl } from "@/shared/site";

/** GitHub, Discord and totum on PyPI (the Python verifier), as icon links that open in a new tab. */
export function SocialLinks({ labels, className = "" }: { labels: Dictionary["nav"]["links"]; className?: string }) {
  const links = [
    { href: repoUrl, label: labels.github, Icon: GitHubIcon },
    { href: discordUrl, label: labels.discord, Icon: DiscordIcon },
    { href: pypiUrl, label: labels.totum, Icon: PythonIcon },
  ];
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
