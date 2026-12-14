import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "react-router";

export interface PagerCopy {
  label: string;
  previous: string;
  next: string;
  /** "Page {page}" */
  page: string;
  /** "Page {page}, current page" */
  current: string;
}

interface PagerProps {
  page: number;
  pages: number;
  /** The page numbers to show, `null` for a gap: see pageWindow() in the problems module. */
  window: (number | null)[];
  /** The address of a page. */
  href: (page: number) => string;
  copy: PagerCopy;
}

const cell = "inline-grid min-h-10 min-w-10 place-items-center rounded-md px-2 text-sm font-semibold tabular-nums";
const step = "inline-flex min-h-10 items-center gap-1 rounded-md px-2 text-sm font-semibold";

/** Numbered pages with Previous and Next, as links, so every page has its own address. Hidden for one page. */
export function Pager({ page, pages, window, href, copy }: PagerProps) {
  if (pages <= 1) return null;
  const say = (text: string, n: number) => text.replace("{page}", String(n));
  return (
    <nav aria-label={copy.label} className="flex flex-wrap items-center gap-1">
      {page > 1 ? (
        <Link to={href(page - 1)} rel="prev" className={`${step} text-muted-foreground hover:bg-band hover:text-ink`}>
          <ChevronLeft aria-hidden className="size-4" />
          <span className="max-sm:sr-only">{copy.previous}</span>
        </Link>
      ) : null}
      {window.map((n, i) =>
        n === null ? (
          <span key={`gap-${i}`} aria-hidden className={`${cell} text-muted-foreground`}>…</span>
        ) : n === page ? (
          <span key={n} aria-current="page" aria-label={say(copy.current, n)} className={`${cell} bg-ink text-paper`}>{n}</span>
        ) : (
          <Link key={n} to={href(n)} aria-label={say(copy.page, n)} className={`${cell} text-muted-foreground hover:bg-band hover:text-ink`}>
            {n}
          </Link>
        ),
      )}
      {page < pages ? (
        <Link to={href(page + 1)} rel="next" className={`${step} text-muted-foreground hover:bg-band hover:text-ink`}>
          <span className="max-sm:sr-only">{copy.next}</span>
          <ChevronRight aria-hidden className="size-4" />
        </Link>
      ) : null}
    </nav>
  );
}
