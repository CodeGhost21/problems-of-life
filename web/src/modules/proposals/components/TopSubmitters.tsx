import { Link } from "react-router";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/design-system";
import type { Locale } from "@/shared/i18n/config";
import { localePath } from "@/shared/i18n";
import { boardWindows, type BoardWindow, type Submitter } from "../lib/top-submitters";

const avatarOf = (handle: string) => `https://github.com/${encodeURIComponent(handle)}.png?size=64`;

/** Contributors ranked by their number of approved submissions. */
export interface BoardTime {
  window: BoardWindow;
  onWindow: (window: BoardWindow) => void;
  copy: { label: string } & Record<BoardWindow, string>;
  /** Said under the board, for example when the server could not rank by period. */
  note?: string;
}

export function TopSubmitters({ copy, locale, rows, empty, id = "top-submitters", time }: { copy: { title: string; problems: string; points: string }; locale: Locale; rows: Submitter[]; empty?: string; id?: string; time?: BoardTime }) {
  if (!rows.length && !empty && !time) return null;
  const number = new Intl.NumberFormat(locale);
  return (
    <section aria-labelledby={id} className="rounded-xl border border-line bg-surface px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={id} className="font-display text-sm font-bold uppercase tracking-wide text-muted-foreground">{copy.title}</h2>
        {time && (
          <div role="group" aria-label={time.copy.label} className="flex gap-1">
            {boardWindows.map((w) => (
              <button
                key={w}
                type="button"
                aria-pressed={time.window === w}
                onClick={() => time.onWindow(w)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${time.window === w ? "bg-litmus text-paper" : "bg-band text-muted-foreground hover:text-ink"}`}
              >
                {time.copy[w]}
              </button>
            ))}
          </div>
        )}
      </div>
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
      {time?.note && <p className="mt-2 text-xs text-muted-foreground">{time.note}</p>}
    </section>
  );
}
