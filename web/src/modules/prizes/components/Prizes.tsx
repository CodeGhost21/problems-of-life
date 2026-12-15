import { Link } from "react-router";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { discordUrl, newTab } from "@/shared/site";
import { localePath } from "@/shared/i18n";

// ponytail: prizes and badges from Neil's designs. Until one is approved, this page promises nothing
// (docs/brand/2026-12-11-approved-claims.md).
export function Prizes({ copy, locale }: { copy: Dictionary["prizes"]; locale: Locale }) {
  return (
    <div className="pt-12">
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{copy.title}</h1>
      <p className="mt-4 max-w-3xl text-lg text-muted-foreground">{copy.lede}</p>

      <section aria-labelledby="today" className="mt-14">
        <h2 id="today" className="font-display text-xl font-bold">{copy.today.title}</h2>
        <p className="mt-2 max-w-3xl text-muted-foreground">{copy.today.body}</p>
        <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
          <Link to={localePath(locale, "/leaderboard")} className="font-medium underline underline-offset-4">{copy.leaderboard}</Link>
          <a {...newTab} href={discordUrl} className="underline underline-offset-4">{copy.discord}</a>
        </p>
      </section>
    </div>
  );
}
