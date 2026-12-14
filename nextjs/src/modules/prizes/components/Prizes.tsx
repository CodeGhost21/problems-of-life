import Link from "next/link";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { discordUrl } from "@/shared/site";

// ponytail: prizes and badges from Neil's designs. Until one is approved, this page promises nothing
// (docs/brand/2026-12-11-approved-claims.md).
export function Prizes({ copy, locale }: { copy: Dictionary["prizes"]; locale: Locale }) {
  return (
    <div className="pt-12">
      <h1 className="font-display text-3xl font-semibold tracking-tight">{copy.title}</h1>
      <p className="mt-4 text-lg text-muted-foreground">{copy.lede}</p>

      <section aria-labelledby="today" className="mt-14">
        <h2 id="today" className="font-display text-xl font-semibold">{copy.today.title}</h2>
        <p className="mt-2 text-muted-foreground">{copy.today.body}</p>
        <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
          <Link href={`/${locale}/leaderboard`} className="font-medium underline underline-offset-4">{copy.leaderboard}</Link>
          <a href={discordUrl} className="underline underline-offset-4">{copy.discord}</a>
        </p>
      </section>
    </div>
  );
}
