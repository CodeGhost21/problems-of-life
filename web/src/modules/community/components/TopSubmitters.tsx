import { Link } from "react-router";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/design-system";
import type { Locale } from "@/shared/i18n/config";
import { localePath } from "@/shared/i18n";
import type { Submitter } from "../lib/top-submitters";

const avatarOf = (handle: string) => `https://github.com/${encodeURIComponent(handle)}.png?size=64`;

/** Contributors ranked by their number of approved submissions. */
export function TopSubmitters({ copy, locale, rows, empty, id = "top-submitters" }: { copy: { title: string; problems: string; points: string }; locale: Locale; rows: Submitter[]; empty?: string; id?: string }) {
  if (!rows.length && !empty) return null;
  const number = new Intl.NumberFormat(locale);
  return (
    <section aria-labelledby={id} className="rounded-xl border border-line bg-surface px-4 py-3">
      <h2 id={id} className="font-display text-sm font-bold uppercase tracking-wide text-muted-foreground">{copy.title}</h2>
      {rows.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">{empty}</p> : <ol className="mt-2 flex flex-wrap gap-2">
        {rows.map((row, i) => (
          <li key={row.handle}>
            <Link
              to={localePath(locale, `/u/${encodeURIComponent(row.handle)}`)}
              className="flex items-center gap-2 rounded-full border border-line bg-band py-1 ps-1 pe-3 text-sm hover:border-litmus"
            >
              <Avatar className="size-7">
                <AvatarImage src={avatarOf(row.handle)} alt="" />
                <AvatarFallback className="text-xs">{row.handle.slice(0, 1).toUpperCase()}</AvatarFallback>
              </Avatar>
              <span className="font-mono text-xs text-muted-foreground">{i + 1}</span>
              <span className="font-semibold">{row.handle}</span>
              <span className="text-muted-foreground">{copy.problems.replace("{count}", number.format(row.problems))}</span>
              <span className="font-bold text-litmus">{copy.points.replace("{count}", number.format(row.points))}</span>
            </Link>
          </li>
        ))}
      </ol>}
    </section>
  );
}
